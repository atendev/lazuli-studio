//! The shell's Document commands, watcher events and the close and quit flush, driven with a recording
//! host and outbox and a real watcher on temp Projects.

mod common;

use common::ProjectActions;
use lazuli_core::binder::DirTrash;
use lazuli_core::project::Registry;
use lazuli_core::watch::WatchOptions;
use lazuli_core::Event;
use lazuli_desktop_lib::dto::{CoreErrorDto, LabelDto, StatusDto};
use lazuli_desktop_lib::dto::{
    ItemKindDto, ParentDto, ResolveChoiceDto, ResolveOutcomeDto, SaveOutcomeDto, SectionDto,
    SnapshotReasonDto,
};
use lazuli_desktop_lib::host::{ProjectChanged, ProjectFileInvalid};
use lazuli_desktop_lib::menu::MenuState;
use lazuli_desktop_lib::shell::{
    ExitDecision, FlushBoard, Outbox, Shell, ShellEvent, Target, WindowHost, FLUSH_TIMEOUT,
};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock, Weak};
use std::time::{Duration, Instant};
use tempfile::TempDir;

const WINDOW: &str = "project-1";

#[derive(Default)]
struct Fake {
    closed: Mutex<Vec<String>>,
    exits: Mutex<u32>,
    events: Mutex<Vec<(Target, Event)>>,
    shell_events: Mutex<Vec<(Target, ShellEvent)>>,
    board: OnceLock<Arc<FlushBoard>>,
    /// What the stand-in UI answers to `flush_request`; `None` is no answer at all.
    answer: Mutex<Option<bool>>,
    shell: OnceLock<Weak<Shell>>,
    /// Whether the window's Project was already freed when the app was told to exit.
    freed_at_exit: Mutex<Option<bool>>,
}

impl Fake {
    fn events(&self) -> Vec<Event> {
        self.events
            .lock()
            .unwrap()
            .iter()
            .map(|(_, e)| e.clone())
            .collect()
    }
    fn changed(&self) -> Vec<Event> {
        self.events()
            .into_iter()
            .filter(|e| matches!(e, Event::DocumentChanged { .. }))
            .collect()
    }
    fn missing(&self) -> usize {
        self.events()
            .iter()
            .filter(|e| matches!(e, Event::DocumentMissing { .. }))
            .count()
    }
    fn closed(&self) -> Vec<String> {
        self.closed.lock().unwrap().clone()
    }
    fn exits(&self) -> u32 {
        *self.exits.lock().unwrap()
    }
    fn answer_with(&self, answer: Option<bool>) {
        *self.answer.lock().unwrap() = answer;
    }
}

impl WindowHost for Fake {
    fn create_window(&self, _: &str, _: &str, _: Option<(u32, u32)>) {}
    fn update_window(&self, _: &str, _: &str, _: Option<(u32, u32)>) {}
    fn focus(&self, _: &str) {}
    fn close(&self, label: &str) {
        self.closed.lock().unwrap().push(label.into());
    }
    fn exit(&self) {
        let freed = self
            .shell
            .get()
            .and_then(Weak::upgrade)
            .map(|shell| shell.window_project(WINDOW).is_none());
        *self.freed_at_exit.lock().unwrap() = freed;
        *self.exits.lock().unwrap() += 1;
    }
    fn pick_folder(&self, _: &str) -> Option<PathBuf> {
        None
    }
    fn home_dir(&self) -> Option<PathBuf> {
        None
    }
    fn refresh_menu(&self, _: &MenuState) {}
}

impl Outbox for Fake {
    fn emit(&self, target: Target, event: Event) {
        let flush = match event {
            Event::FlushRequest { token } => Some(token),
            _ => None,
        };
        self.events.lock().unwrap().push((target, event));
        if let Some(token) = flush {
            let answer = *self.answer.lock().unwrap();
            if let (Some(ok), Some(board)) = (answer, self.board.get()) {
                board.answer(token, ok);
            }
        }
    }
    fn emit_shell(&self, target: Target, event: ShellEvent) {
        self.shell_events.lock().unwrap().push((target, event));
    }
}

struct Rig {
    _data: TempDir,
    work: TempDir,
    fake: Arc<Fake>,
    shell: Arc<Shell>,
}

fn quiet(options: WatchOptions) -> WatchOptions {
    WatchOptions {
        log: Arc::new(|_| {}),
        ..options
    }
}

/// A shell whose watcher runs at the product's speed.
fn rig() -> Rig {
    rig_with(quiet(WatchOptions::default()))
}

/// A shell whose watcher reports nothing on its own for an hour, so only a re-check can find a change.
fn sleepy_rig() -> Rig {
    rig_with(quiet(WatchOptions {
        debounce: Duration::from_secs(3600),
        poll_interval: Duration::from_secs(3600),
        force_poll: true,
        ..WatchOptions::default()
    }))
}

fn rig_with(options: WatchOptions) -> Rig {
    let data = TempDir::new().unwrap();
    let work = TempDir::new().unwrap();
    let trash = work.path().join("trash");
    std::fs::create_dir_all(&trash).unwrap();
    let fake = Arc::new(Fake::default());
    fake.answer_with(Some(true));
    let shell = Shell::new(
        data.path(),
        fake.clone(),
        fake.clone(),
        Arc::new(DirTrash::new(&trash)),
    )
    .with_watch_options(options)
    .with_flush_timeout(Duration::from_millis(300));
    let shell = Arc::new(shell);
    let _ = fake.board.set(shell.flush_board());
    let _ = fake.shell.set(Arc::downgrade(&shell));
    Rig {
        _data: data,
        work,
        fake,
        shell,
    }
}

/// Makes a Project with one Document, opens it in `project-1` and returns the Document's id and file.
fn open_with_document(r: &Rig, text: &str) -> (String, PathBuf) {
    let project = Registry::default().create(r.work.path(), "Book").unwrap();
    let root = project.root().to_path_buf();
    project.close();
    r.shell.launch(Some(root.clone()));
    let node = r
        .shell
        .item_create(
            WINDOW,
            ParentDto::Section(SectionDto::Manuscript),
            None,
            ItemKindDto::Document,
            Some("Chapter".to_string()),
        )
        .unwrap();
    let file = find_file(&root, "Chapter.md").expect("the Document's file");
    std::fs::write(&file, text).unwrap();
    (node.id, file)
}

fn find_file(dir: &Path, name: &str) -> Option<PathBuf> {
    for entry in std::fs::read_dir(dir).ok()?.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if let Some(found) = find_file(&path, name) {
                return Some(found);
            }
        } else if entry.file_name().to_string_lossy() == name {
            return Some(path);
        }
    }
    None
}

fn wait_until(what: &str, mut done: impl FnMut() -> bool) {
    let start = Instant::now();
    while !done() {
        assert!(
            start.elapsed() < Duration::from_secs(20),
            "timed out waiting for {what}"
        );
        std::thread::sleep(Duration::from_millis(25));
    }
}

/// Lets the watcher's debounce (200 ms) pass a few times, so a stray second event would have arrived.
fn settle() {
    std::thread::sleep(Duration::from_millis(900));
}

#[test]
fn save_results_pass_through_the_shell_unchanged() {
    let r = sleepy_rig();
    let (id, file) = open_with_document(&r, "one\ntwo\nthree\n");
    let opened = r.shell.document_open(WINDOW, &id).unwrap();
    assert_eq!(opened.text, "one\ntwo\nthree\n");

    let SaveOutcomeDto::Saved { hash } = r
        .shell
        .document_save(WINDOW, &id, &opened.hash, "one\ntwo\nthree\nfour\n")
        .unwrap()
    else {
        panic!("a save over the base is Saved");
    };
    assert_eq!(
        r.shell
            .document_save(WINDOW, &id, &hash, "one\ntwo\nthree\nfour\n")
            .unwrap(),
        SaveOutcomeDto::Unchanged { hash: hash.clone() }
    );

    // The disk changes away from the base on a far-off line: the edits merge.
    std::fs::write(&file, "ONE\ntwo\nthree\nfour\n").unwrap();
    let merged = r
        .shell
        .document_save(WINDOW, &id, &hash, "one\ntwo\nthree\nfour\nfive\n")
        .unwrap();
    assert!(
        matches!(&merged, SaveOutcomeDto::Merged { text, .. } if text == "ONE\ntwo\nthree\nfour\nfive\n"),
        "{merged:?}"
    );

    // Both sides change the same line: a conflict, with the disk text, and nothing written.
    let SaveOutcomeDto::Merged { hash, .. } = merged else {
        unreachable!()
    };
    std::fs::write(&file, "ONE\ntwo\nTHREE\nfour\nfive\n").unwrap();
    let conflict = r
        .shell
        .document_save(WINDOW, &id, &hash, "ONE\ntwo\nthree!\nfour\nfive\n")
        .unwrap();
    let SaveOutcomeDto::Conflict {
        disk_text,
        disk_hash,
    } = conflict
    else {
        panic!("overlapping edits are a Conflict");
    };
    assert_eq!(disk_text, "ONE\ntwo\nTHREE\nfour\nfive\n");
    assert_eq!(
        std::fs::read_to_string(&file).unwrap(),
        "ONE\ntwo\nTHREE\nfour\nfive\n"
    );

    let resolved = r
        .shell
        .document_resolve(
            WINDOW,
            &id,
            &disk_hash,
            "ONE\ntwo\nthree!\nfour\nfive\n",
            ResolveChoiceDto::UseDisk,
        )
        .unwrap();
    assert!(matches!(resolved, ResolveOutcomeDto::Resolved { text, .. } if text == disk_text));

    std::fs::remove_file(&file).unwrap();
    assert_eq!(
        r.shell
            .document_save(WINDOW, &id, &disk_hash, "anything\n")
            .unwrap(),
        SaveOutcomeDto::Missing
    );
}

#[test]
fn an_outside_edit_reaches_the_window_as_one_document_changed() {
    let r = rig();
    let (id, file) = open_with_document(&r, "before\n");
    r.shell.document_open(WINDOW, &id).unwrap();

    // Renamed into place, so no read can see half of the write.
    let written = r.work.path().join("after.md");
    std::fs::write(&written, "after\n").unwrap();
    std::fs::rename(&written, &file).unwrap();
    wait_until("document_changed", || !r.fake.changed().is_empty());
    settle();

    let changed = r.fake.changed();
    assert_eq!(changed.len(), 1, "{changed:?}");
    assert!(matches!(
        &changed[0],
        Event::DocumentChanged { id: got, text, .. } if *got == id && text == "after\n"
    ));
    let to_window = r.fake.events.lock().unwrap().iter().any(|(target, event)| {
        matches!(event, Event::DocumentChanged { .. }) && *target == Target::Window(WINDOW.into())
    });
    assert!(to_window, "it goes to the window that holds the Project");
}

#[test]
fn the_apps_own_save_sends_no_document_changed() {
    let r = rig();
    let (id, _) = open_with_document(&r, "before\n");
    let opened = r.shell.document_open(WINDOW, &id).unwrap();
    r.shell
        .document_save(WINDOW, &id, &opened.hash, "after\n")
        .unwrap();
    settle();
    r.shell.window_focused(WINDOW);
    settle();
    assert!(r.fake.changed().is_empty(), "{:?}", r.fake.changed());
}

#[test]
fn a_vanished_file_reaches_the_window_as_document_missing() {
    let r = rig();
    let (id, file) = open_with_document(&r, "text\n");
    r.shell.document_open(WINDOW, &id).unwrap();
    std::fs::remove_file(&file).unwrap();
    wait_until("document_missing", || r.fake.missing() > 0);
    assert!(r
        .fake
        .events()
        .iter()
        .any(|e| matches!(e, Event::DocumentMissing { id: got } if *got == id)));
}

#[test]
fn window_focus_rechecks_the_open_document() {
    let r = sleepy_rig();
    let (id, file) = open_with_document(&r, "before\n");
    r.shell.document_open(WINDOW, &id).unwrap();
    std::fs::write(&file, "after\n").unwrap();
    assert!(r.fake.changed().is_empty(), "the sleepy watcher is silent");
    r.shell.window_focused(WINDOW);
    wait_until("document_changed after focus", || {
        !r.fake.changed().is_empty()
    });
    r.shell.window_focused(WINDOW);
    settle();
    assert_eq!(r.fake.changed().len(), 1, "one edit is reported once");
}

#[test]
fn a_snapshot_of_text_only_the_window_holds_is_kept() {
    let r = sleepy_rig();
    let (id, _) = open_with_document(&r, "disk\n");
    r.shell.document_open(WINDOW, &id).unwrap();
    r.shell
        .snapshot_write(
            WINDOW,
            &id,
            "unsaved words\n",
            SnapshotReasonDto::CloseAnyway,
        )
        .unwrap();
    let dir = r.work.path().join("Book/.lazuli/snapshots").join(&id);
    let kept: Vec<String> = std::fs::read_dir(dir)
        .unwrap()
        .flatten()
        .filter(|e| e.file_name().to_string_lossy().ends_with(".md"))
        .map(|e| std::fs::read_to_string(e.path()).unwrap())
        .collect();
    assert_eq!(kept, vec!["unsaved words\n".to_string()]);
}

/// Makes the Project's folders read-only, as a mounted read-only disk or a permission change would.
#[cfg(unix)]
fn lock_project(root: &Path, file: &Path, id: &str, mode: u32) {
    use std::os::unix::fs::PermissionsExt;
    let set = |dir: &Path| {
        if dir.exists() {
            std::fs::set_permissions(dir, std::fs::Permissions::from_mode(mode)).unwrap();
        }
    };
    let snaps = root.join(".lazuli/snapshots");
    set(&snaps.join(id));
    set(&snaps);
    set(&root.join(".lazuli"));
    set(file.parent().unwrap());
}

#[cfg(unix)]
#[test]
fn a_read_only_project_fails_the_save_and_close_anyway_leaves_a_rescue_snapshot() {
    let r = sleepy_rig();
    let (id, file) = open_with_document(&r, "disk\n");
    let opened = r.shell.document_open(WINDOW, &id).unwrap();
    let root = r.work.path().join("Book");
    lock_project(&root, &file, &id, 0o555);

    // A process that ignores permissions (root) cannot make a folder read-only; nothing to prove then.
    let probe = file.parent().unwrap().join("probe");
    if std::fs::write(&probe, "x").is_ok() {
        lock_project(&root, &file, &id, 0o755);
        eprintln!("skipped: this process ignores folder permissions (root)");
        return;
    }

    let result = r
        .shell
        .document_save(WINDOW, &id, &opened.hash, "disk\ntyped words\n");
    assert!(result.is_err(), "a save into a read-only folder fails");
    assert_eq!(std::fs::read_to_string(&file).unwrap(), "disk\n");

    // Save a copy goes to a place that can be written.
    let copy = r.work.path().join("copy.md");
    r.shell
        .save_copy(WINDOW, "disk\ntyped words\n", &copy)
        .unwrap();
    assert_eq!(
        std::fs::read_to_string(&copy).unwrap(),
        "disk\ntyped words\n"
    );

    // Close anyway: the Project cannot hold the snapshot, so it lands in the app-data rescue folder.
    r.shell
        .snapshot_write(
            WINDOW,
            &id,
            "disk\ntyped words\n",
            SnapshotReasonDto::CloseAnyway,
        )
        .unwrap();
    lock_project(&root, &file, &id, 0o755);
    let rescued: Vec<String> = std::fs::read_dir(r._data.path().join("rescue/Book"))
        .expect("the rescue folder for the Project")
        .flatten()
        .map(|e| std::fs::read_to_string(e.path()).unwrap())
        .collect();
    assert_eq!(rescued, vec!["disk\ntyped words\n".to_string()]);
}

#[test]
fn recreate_and_save_copy_work_through_the_shell() {
    let r = sleepy_rig();
    let (id, file) = open_with_document(&r, "words\n");
    r.shell.document_open(WINDOW, &id).unwrap();
    let copy = r.work.path().join("copy.md");
    r.shell.save_copy(WINDOW, "copied\n", &copy).unwrap();
    assert_eq!(std::fs::read_to_string(&copy).unwrap(), "copied\n");

    std::fs::remove_file(&file).unwrap();
    let again = r.shell.document_recreate(WINDOW, &id).unwrap();
    assert_eq!(again.text, "words\n");
    assert_eq!(std::fs::read_to_string(&file).unwrap(), "words\n");
    r.shell.document_close(WINDOW).unwrap();
}

#[test]
fn a_close_waits_for_the_flush_and_goes_ahead_when_it_worked() {
    let r = rig();
    open_with_document(&r, "text\n");
    assert!(r.shell.close_requested(WINDOW));
    assert!(r
        .fake
        .events()
        .iter()
        .any(|e| matches!(e, Event::FlushRequest { .. })));
    assert_eq!(r.fake.closed(), vec![WINDOW.to_string()]);
}

#[test]
fn a_flush_that_reports_failure_stops_the_close() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(Some(false));
    assert!(!r.shell.close_requested(WINDOW));
    assert!(r.fake.closed().is_empty());
    assert!(
        r.fake.shell_events.lock().unwrap().is_empty(),
        "the window already shows its Save failed dialog"
    );
    // The window is still bound, so the writer can retry the close.
    r.fake.answer_with(Some(true));
    assert!(r.shell.close_requested(WINDOW));
    assert_eq!(r.fake.closed(), vec![WINDOW.to_string()]);
}

#[test]
fn a_flush_nobody_answers_stops_the_close_and_starts_the_save_failed_path() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(None);
    let start = Instant::now();
    assert!(!r.shell.close_requested(WINDOW));
    assert!(start.elapsed() < Duration::from_secs(5), "it must not hang");
    assert!(r.fake.closed().is_empty());
    let timed_out = r
        .fake
        .shell_events
        .lock()
        .unwrap()
        .iter()
        .any(|(t, e)| *t == Target::Window(WINDOW.into()) && *e == ShellEvent::FlushTimedOut);
    assert!(timed_out);
}

#[test]
fn a_late_answer_to_a_timed_out_flush_does_nothing() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(None);
    assert!(!r.shell.close_requested(WINDOW));
    r.shell.flush_done(1, true);
    assert!(r.fake.closed().is_empty());
}

#[test]
fn the_default_flush_wait_is_ten_seconds() {
    assert_eq!(FLUSH_TIMEOUT, Duration::from_secs(10));
}

#[test]
fn quit_flushes_every_window_and_one_failure_stops_it() {
    let r = rig();
    open_with_document(&r, "text\n");
    let second = Registry::default().create(r.work.path(), "Other").unwrap();
    let second_root = second.root().to_path_buf();
    second.close();
    r.shell.second_launch(Some(second_root));

    r.fake.answer_with(Some(false));
    assert!(!r.shell.quit());
    assert_eq!(r.fake.exits(), 0);
    let flushes = r
        .fake
        .events()
        .iter()
        .filter(|e| matches!(e, Event::FlushRequest { .. }))
        .count();
    assert_eq!(flushes, 2, "every window is asked");

    r.fake.answer_with(Some(true));
    assert!(r.shell.quit());
    assert_eq!(r.fake.exits(), 1);
}

#[test]
fn quit_frees_every_project_before_the_app_exits() {
    let r = rig();
    open_with_document(&r, "text\n");
    assert!(r.shell.window_project(WINDOW).is_some());
    assert!(r.shell.quit());
    assert_eq!(r.fake.exits(), 1);
    assert_eq!(
        *r.fake.freed_at_exit.lock().unwrap(),
        Some(true),
        "the watcher is joined before exit, not on a detached thread"
    );
}

fn flush_requests(r: &Rig) -> usize {
    r.fake
        .events()
        .iter()
        .filter(|e| matches!(e, Event::FlushRequest { .. }))
        .count()
}

#[test]
fn an_exit_the_shell_started_goes_ahead_without_a_second_flush() {
    let r = rig();
    open_with_document(&r, "text\n");
    assert_eq!(r.shell.exit_request(Some(0), true), ExitDecision::Proceed);
    assert_eq!(flush_requests(&r), 0);
}

#[test]
fn an_exit_with_no_window_left_goes_ahead() {
    let r = rig();
    assert_eq!(r.shell.exit_request(None, false), ExitDecision::Proceed);
    assert_eq!(flush_requests(&r), 0);
}

#[test]
fn an_os_exit_request_flushes_every_window_and_then_exits() {
    let r = rig();
    open_with_document(&r, "text\n");
    assert_eq!(r.shell.exit_request(None, true), ExitDecision::Deferred);
    wait_until("the app to exit after the flush", || r.fake.exits() == 1);
    assert_eq!(flush_requests(&r), 1);
}

#[test]
fn an_os_exit_request_waits_for_a_window_that_answers_late() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(None);
    assert_eq!(r.shell.exit_request(None, true), ExitDecision::Deferred);
    wait_until("the flush request", || flush_requests(&r) == 1);
    assert_eq!(r.fake.exits(), 0, "no answer yet, so the app is still up");
    let token = r
        .fake
        .events()
        .into_iter()
        .find_map(|e| match e {
            Event::FlushRequest { token } => Some(token),
            _ => None,
        })
        .unwrap();
    r.shell.flush_done(token, true);
    wait_until("the app to exit", || r.fake.exits() == 1);
}

#[test]
fn an_os_exit_request_nobody_answers_keeps_the_app_up_and_starts_the_save_failed_path() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(None);
    assert_eq!(r.shell.exit_request(None, true), ExitDecision::Deferred);
    let timed_out =
        || {
            r.fake.shell_events.lock().unwrap().iter().any(|(t, e)| {
                *t == Target::Window(WINDOW.into()) && *e == ShellEvent::FlushTimedOut
            })
        };
    wait_until("the timeout event", timed_out);
    assert_eq!(r.fake.exits(), 0);
    // The writer fixes the problem and the next request goes through.
    r.fake.answer_with(Some(true));
    assert_eq!(r.shell.exit_request(None, true), ExitDecision::Deferred);
    wait_until("the app to exit", || r.fake.exits() == 1);
}

#[test]
fn an_os_exit_request_whose_flush_fails_keeps_the_app_up() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(Some(false));
    assert_eq!(r.shell.exit_request(None, true), ExitDecision::Deferred);
    wait_until("the flush request", || flush_requests(&r) == 1);
    settle();
    assert_eq!(r.fake.exits(), 0, "a failed save leaves the app up");
}

#[cfg(unix)]
#[test]
fn sigterm_runs_the_quit_flush_and_then_exits() {
    let r = rig();
    open_with_document(&r, "text\n");
    lazuli_desktop_lib::signals::install(Arc::clone(&r.shell)).unwrap();
    signal_hook::low_level::raise(signal_hook::consts::SIGTERM).unwrap();
    wait_until("SIGTERM to end in a clean exit", || r.fake.exits() == 1);
    assert_eq!(flush_requests(&r), 1, "the Document was flushed first");
}

/// The project.json of the Project open in `project-1`.
fn project_file(r: &Rig) -> PathBuf {
    let view = r
        .shell
        .window_project(WINDOW)
        .expect("the window holds a Project");
    PathBuf::from(view.path)
        .join(".lazuli")
        .join("project.json")
}

/// Rewrites project.json the way another program does: a temp file, then a rename.
fn rewrite_project_json(file: &Path, change: impl FnOnce(&mut serde_json::Value)) {
    let mut json: serde_json::Value =
        serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap();
    change(&mut json);
    let temp = file.with_file_name("project.json.incoming");
    std::fs::write(&temp, serde_json::to_string_pretty(&json).unwrap()).unwrap();
    std::fs::rename(&temp, file).unwrap();
}

impl Fake {
    fn project_events(&self) -> Vec<(Target, Event)> {
        self.events
            .lock()
            .unwrap()
            .iter()
            .filter(|(_, e)| {
                matches!(
                    e,
                    Event::ProjectChanged { .. } | Event::ProjectFileInvalid { .. }
                )
            })
            .cloned()
            .collect()
    }
}

#[test]
fn an_outside_project_json_edit_reaches_the_window_as_one_project_changed() {
    let r = rig();
    open_with_document(&r, "text\n");
    let file = project_file(&r);

    rewrite_project_json(&file, |json| {
        json["labels"] = serde_json::json!([{ "name": "Draft", "color": "#aabbcc" }]);
        json["statuses"] = serde_json::json!([{ "name": "Done" }]);
    });
    wait_until("project_changed", || !r.fake.project_events().is_empty());
    settle();

    let events = r.fake.project_events();
    assert_eq!(events.len(), 1, "{events:?}");
    assert_eq!(events[0].0, Target::Window(WINDOW.into()));
    let Event::ProjectChanged { labels, statuses } = &events[0].1 else {
        panic!("expected project_changed, got {:?}", events[0].1);
    };
    assert_eq!(
        ProjectChanged::from_core(labels, statuses),
        ProjectChanged {
            labels: vec![LabelDto {
                name: "Draft".into(),
                color: Some("#aabbcc".into())
            }],
            statuses: vec![StatusDto {
                name: "Done".into()
            }],
        }
    );
}

#[test]
fn a_newer_project_json_format_reaches_the_window_as_one_project_file_invalid() {
    let r = rig();
    open_with_document(&r, "text\n");
    let file = project_file(&r);

    rewrite_project_json(&file, |json| json["format"] = serde_json::json!(999));
    wait_until("project_file_invalid", || {
        !r.fake.project_events().is_empty()
    });
    settle();

    let events = r.fake.project_events();
    assert_eq!(events.len(), 1, "{events:?}");
    assert_eq!(events[0].0, Target::Window(WINDOW.into()));
    let Event::ProjectFileInvalid { error } = &events[0].1 else {
        panic!("expected project_file_invalid, got {:?}", events[0].1);
    };
    assert_eq!(
        ProjectFileInvalid::from_core(error.clone()),
        ProjectFileInvalid {
            error: CoreErrorDto::FormatTooNew
        }
    );
}

#[test]
fn a_window_whose_page_died_closes_without_a_flush() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(None);
    assert!(
        !r.shell.close_requested(WINDOW),
        "a silent page holds the window"
    );

    r.shell.page_lost(WINDOW);
    assert!(r.shell.close_requested(WINDOW));
}

#[test]
fn a_page_that_loads_again_must_flush_before_it_closes() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(None);
    r.shell.page_lost(WINDOW);
    r.shell.page_loaded(WINDOW);

    assert!(!r.shell.quit());
}

#[test]
fn a_page_that_dies_during_the_flush_stops_the_wait() {
    let r = rig();
    open_with_document(&r, "text\n");
    r.fake.answer_with(None);
    let shell = r.shell.clone();
    let closing = std::thread::spawn(move || shell.close_requested(WINDOW));
    std::thread::sleep(Duration::from_millis(50));

    r.shell.page_lost(WINDOW);
    assert!(closing.join().unwrap());
}
