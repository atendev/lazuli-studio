//! The watcher. File-watcher timing differs per OS, so every test waits for a settled end state with a
//! generous timeout and never asserts on the order of raw events.

use lazuli_core::binder::{ItemKind, Parent, Section};
use lazuli_core::document::SaveOutcome;
use lazuli_core::events::RecordingSink;
use lazuli_core::project::{Migration, OpenOutcome, Project, Registry};
use lazuli_core::snapshots;
use lazuli_core::watch::{watch, WatchHandle, WatchMode, WatchOptions};
use lazuli_core::{CoreError, Event};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const MS: Parent = Parent::Section(Section::Manuscript);
const WAIT: Duration = Duration::from_secs(30);
/// How long to keep watching for an event that must not come.
const QUIET: Duration = Duration::from_millis(1500);
/// How long a nudging wait lets the watcher work before it nudges the folder again.
const NUDGE_EVERY: Duration = Duration::from_secs(2);

struct Rig {
    _dir: tempfile::TempDir,
    project: Arc<Mutex<Project>>,
    sink: Arc<RecordingSink>,
    handle: WatchHandle,
    id: String,
    file: PathBuf,
    root: PathBuf,
    log: Arc<Mutex<Vec<String>>>,
}

fn options(log: &Arc<Mutex<Vec<String>>>) -> WatchOptions {
    let log = Arc::clone(log);
    WatchOptions {
        poll_interval: Duration::from_millis(200),
        log: Arc::new(move |line: &str| log.lock().unwrap().push(line.to_string())),
        ..WatchOptions::default()
    }
}

/// A Project with one open Document `Chapter` holding `text`, watched.
fn rig_with(text: &str, tweak: impl FnOnce(&mut WatchOptions)) -> Rig {
    let dir = tempfile::tempdir().unwrap();
    let mut project = Registry::default().create(dir.path(), "Novel").unwrap();
    let node = project
        .item_create(&MS, None, ItemKind::Document, Some("Chapter"))
        .unwrap();
    let root = project.root().to_path_buf();
    let file = root.join("Manuscript").join(&node.name);
    fs::write(&file, text).unwrap();
    project.document_open(&node.id).unwrap();
    let project = Arc::new(Mutex::new(project));
    let sink = Arc::new(RecordingSink::default());
    let log = Arc::new(Mutex::new(Vec::new()));
    let mut opts = options(&log);
    tweak(&mut opts);
    let handle = watch(Arc::clone(&project), sink.clone(), opts).unwrap();
    // Let the watcher settle before the first change.
    std::thread::sleep(Duration::from_millis(500));
    Rig {
        _dir: dir,
        project,
        sink,
        handle,
        id: node.id,
        file,
        root,
        log,
    }
}

fn rig(text: &str) -> Rig {
    rig_with(text, |_| {})
}

fn wait_until(what: &str, mut cond: impl FnMut() -> bool) {
    let start = Instant::now();
    while start.elapsed() < WAIT {
        if cond() {
            return;
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    panic!("timed out waiting for {what}");
}

/// Like [`wait_until`], for a change macOS FSEvents may deliver late or never. After each `NUDGE_EVERY`
/// without the end state it adds and removes a scratch file in `dir`. That is a fresh create and remove
/// in the folder, which the watcher reconciles like any outside change, and a reconcile finds a renamed
/// Item by its content, so one later report from the folder is enough to reach the end state. The scratch
/// file is gone before the quiet-period assertions and never changes the open Document's text.
fn wait_until_nudging(what: &str, dir: &std::path::Path, mut cond: impl FnMut() -> bool) {
    let start = Instant::now();
    let mut nudged = 0;
    while start.elapsed() < WAIT {
        if cond() {
            return;
        }
        if start.elapsed() >= NUDGE_EVERY * (nudged + 1) {
            nudged += 1;
            let scratch = dir.join("nudge.scratch");
            let _ = fs::write(&scratch, "");
            let _ = fs::remove_file(&scratch);
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    panic!("timed out waiting for {what}");
}

impl Rig {
    fn changed(&self) -> Vec<(String, String)> {
        self.sink
            .events()
            .into_iter()
            .filter_map(|e| match e {
                Event::DocumentChanged { text, hash, .. } => Some((text, hash)),
                _ => None,
            })
            .collect()
    }

    fn changed_texts(&self) -> Vec<String> {
        self.changed().into_iter().map(|(text, _)| text).collect()
    }

    fn missing(&self) -> usize {
        self.sink
            .events()
            .iter()
            .filter(|e| matches!(e, Event::DocumentMissing { .. }))
            .count()
    }

    fn binder_events(&self) -> usize {
        self.sink
            .events()
            .iter()
            .filter(|e| matches!(e, Event::BinderChanged { .. }))
            .count()
    }
}

/// Writes `text` the way another program does: a temp file, then a rename over the target.
fn atomic_replace(path: &std::path::Path, text: &str) {
    let temp = path.with_file_name("Chapter.md.swp-temp");
    fs::write(&temp, text).unwrap();
    fs::rename(&temp, path).unwrap();
}

#[test]
fn lazuli_own_save_raises_no_document_changed() {
    let r = rig("one\n");
    let base = r
        .project
        .lock()
        .unwrap()
        .document_base_hash()
        .unwrap()
        .to_string();
    let saved = r
        .project
        .lock()
        .unwrap()
        .document_save(&r.id, &base, "one\ntwo\n")
        .unwrap();
    assert!(matches!(saved, SaveOutcome::Saved { .. }), "{saved:?}");
    std::thread::sleep(QUIET);
    assert!(r.changed().is_empty(), "{:?}", r.sink.events());
    assert_eq!(r.missing(), 0);
}

#[test]
fn an_outside_edit_raises_exactly_one_document_changed() {
    let r = rig("one\n");
    fs::write(&r.file, "one\nedited elsewhere\n").unwrap();
    wait_until("document_changed", || !r.changed().is_empty());
    std::thread::sleep(QUIET);
    let changed = r.changed();
    assert_eq!(changed.len(), 1, "{:?}", r.sink.events());
    assert_eq!(changed[0].0, "one\nedited elsewhere\n");
}

#[test]
fn an_atomic_replace_by_another_program_is_an_edit_not_a_delete() {
    let r = rig("one\n");
    atomic_replace(&r.file, "replaced\n");
    wait_until("document_changed", || !r.changed().is_empty());
    std::thread::sleep(QUIET);
    assert_eq!(r.changed().len(), 1, "{:?}", r.sink.events());
    assert_eq!(r.changed()[0].0, "replaced\n");
    assert_eq!(r.missing(), 0);
    assert!(r.project.lock().unwrap().binder_get().missing.is_empty());
}

#[test]
fn a_delete_emits_document_missing_and_writes_the_deleted_snapshot() {
    let r = rig("precious\n");
    fs::remove_file(&r.file).unwrap();
    wait_until("document_missing", || r.missing() > 0);
    std::thread::sleep(QUIET);
    assert_eq!(r.missing(), 1, "{:?}", r.sink.events());
    let lazuli = r.root.join(".lazuli");
    let entries = snapshots::list(&lazuli, &r.id);
    assert_eq!(entries.len(), 1);
    assert_eq!(entries[0].reason.as_str(), "deleted");
    let bytes = fs::read(lazuli.join("snapshots").join(&r.id).join(&entries[0].file)).unwrap();
    assert_eq!(bytes, b"precious\n");
}

#[test]
fn a_file_that_returns_is_an_ordinary_outside_edit() {
    let r = rig("precious\n");
    fs::remove_file(&r.file).unwrap();
    wait_until("document_missing", || r.missing() > 0);
    fs::write(&r.file, "back, but different\n").unwrap();
    wait_until("document_changed after the return", || {
        r.changed()
            .iter()
            .any(|(text, _)| text == "back, but different\n")
    });
    assert_eq!(r.missing(), 1);
    let binder = r.project.lock().unwrap().binder_get();
    assert!(binder.missing.is_empty());
}

#[test]
fn the_poll_fallback_runs_when_the_recursive_watcher_fails_and_logs_it() {
    let r = rig_with("one\n", |o| o.force_poll = true);
    assert_eq!(r.handle.mode(), WatchMode::Poll);
    assert!(
        r.log.lock().unwrap().iter().any(|l| l.contains("poll")),
        "{:?}",
        r.log.lock().unwrap()
    );
    fs::write(&r.file, "one\npolled\n").unwrap();
    wait_until("document_changed by polling", || !r.changed().is_empty());
    assert_eq!(r.changed()[0].0, "one\npolled\n");
}

#[test]
fn the_native_watcher_is_the_default() {
    let r = rig("one\n");
    assert_eq!(r.handle.mode(), WatchMode::Native);
}

#[test]
fn a_binder_replaced_from_outside_is_reloaded() {
    let r = rig("one\n");
    let path = r.root.join(".lazuli/binder.json");
    let mut json: serde_json::Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    json["synced_from"] = serde_json::json!("another machine");
    let text = serde_json::to_string_pretty(&json).unwrap();
    let temp = r.root.join(".lazuli/binder.json.incoming");
    fs::write(&temp, text).unwrap();
    fs::rename(&temp, &path).unwrap();
    wait_until("the reloaded binder", || {
        r.project
            .lock()
            .unwrap()
            .binder_get()
            .extra
            .contains_key("synced_from")
    });
    wait_until("binder_changed", || r.binder_events() > 0);
    let last = r.sink.events().into_iter().rev().find_map(|e| match e {
        Event::BinderChanged { tree } => Some(tree),
        _ => None,
    });
    assert!(last.unwrap().extra.contains_key("synced_from"));
}

#[test]
fn an_unparsable_binder_keeps_the_binder_in_memory() {
    let r = rig("one\n");
    let before = r.project.lock().unwrap().binder_get();
    fs::write(r.root.join(".lazuli/binder.json"), "{ not json").unwrap();
    std::thread::sleep(QUIET);
    assert_eq!(r.project.lock().unwrap().binder_get(), before);
    assert_eq!(r.binder_events(), 0);
    // The next binder change writes it out again.
    r.project
        .lock()
        .unwrap()
        .item_create(&MS, None, ItemKind::Document, Some("Second"))
        .unwrap();
    let text = fs::read_to_string(r.root.join(".lazuli/binder.json")).unwrap();
    assert!(serde_json::from_str::<serde_json::Value>(&text).is_ok());
}

#[test]
fn sync_conflict_copies_are_ignored_and_kept() {
    let r = rig("one\n");
    let copy = r
        .root
        .join(".lazuli/binder.sync-conflict-20261210-ABC.json");
    fs::write(&copy, "{ whatever the other machine had").unwrap();
    std::thread::sleep(QUIET);
    assert!(copy.exists());
    assert_eq!(r.binder_events(), 0);
    assert!(r.changed().is_empty());
}

#[test]
fn a_new_file_from_outside_reconciles_into_the_binder() {
    let r = rig("one\n");
    fs::write(r.root.join("Manuscript/Added.md"), "new\n").unwrap();
    wait_until("binder_changed for the new file", || r.binder_events() > 0);
    let binder = r.project.lock().unwrap().binder_get();
    assert_eq!(binder.manuscript.len(), 2);
}

#[test]
fn an_outside_rename_keeps_the_open_document_on_its_item() {
    let r = rig("one\n");
    fs::rename(&r.file, r.root.join("Manuscript/Renamed.md")).unwrap();
    // macOS FSEvents can drop or delay a rename's event, so this wait nudges the folder (see
    // `wait_until_nudging`). A watcher that stopped reporting still fails: a nudge only helps once the
    // file system reports the folder again.
    wait_until_nudging("the rename", &r.root.join("Manuscript"), || {
        r.project.lock().unwrap().item_path(&r.id).ok().as_deref() == Some("Manuscript/Renamed.md")
    });
    std::thread::sleep(QUIET);
    assert_eq!(r.missing(), 0);
    assert!(r.changed().is_empty());
}

#[test]
fn recheck_finds_a_change_the_watcher_did_not_report() {
    let r = rig("one\n");
    // The core function behind the focus-regain backstop, called directly.
    fs::write(&r.file, "one\nsilent\n").unwrap();
    let event = r.project.lock().unwrap().document_recheck().unwrap();
    assert!(
        matches!(event, Some(Event::DocumentChanged { ref text, .. }) if text == "one\nsilent\n")
    );
}

#[test]
fn recheck_is_quiet_when_the_disk_matches_the_base() {
    let r = rig("one\n");
    assert_eq!(r.project.lock().unwrap().document_recheck().unwrap(), None);
}

#[test]
fn the_handle_recheck_reports_through_the_worker() {
    let r = rig("one\n");
    fs::write(&r.file, "one\nsilent\n").unwrap();
    r.handle.recheck();
    wait_until("document_changed", || !r.changed().is_empty());
}

#[test]
fn saves_interleaved_with_outside_renames_never_corrupt_the_binder_or_drop_an_event() {
    let r = rig("start\n");
    let manuscript = r.root.join("Manuscript");
    let mut at = r.file.clone();
    for i in 0..100 {
        {
            let mut project = r.project.lock().unwrap();
            if let Some(base) = project.document_base_hash().map(str::to_string) {
                let _ = project.document_save(&r.id, &base, &format!("save {i}\n"));
            }
        }
        let next = manuscript.join(format!("Moved {i}.md"));
        if fs::rename(&at, &next).is_ok() {
            at = next;
        }
        if i % 10 == 0 {
            std::thread::sleep(Duration::from_millis(30));
        }
    }
    let last = at.file_name().unwrap().to_string_lossy().to_string();
    wait_until("the binder to settle on the last name", || {
        let project = r.project.lock().unwrap();
        project
            .binder_get()
            .manuscript
            .iter()
            .any(|n| n.name == last)
    });
    std::thread::sleep(QUIET);
    // binder.json parses and matches the memory; nothing is left to reconcile.
    let on_disk: lazuli_core::binder::Binder =
        serde_json::from_slice(&fs::read(r.root.join(".lazuli/binder.json")).unwrap()).unwrap();
    let mut project = r.project.lock().unwrap();
    assert_eq!(on_disk, project.binder_get());
    assert!(project.reconcile().unwrap().is_empty());
    assert_eq!(project.binder_get().manuscript.len(), 1);
    // No save recreated a stale path: the folder holds the one file, under its last name. A dropped
    // rename would leave the binder on an earlier name, which the wait above rules out.
    let files: Vec<String> = fs::read_dir(&manuscript)
        .unwrap()
        .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    assert_eq!(files, vec![last], "{files:?}");
    drop(project);
    assert!(r.binder_events() > 0);
}

#[test]
fn dropping_the_handle_stops_the_worker() {
    let r = rig("one\n");
    let Rig {
        handle, sink, file, ..
    } = r;
    drop(handle);
    fs::write(&file, "after the stop\n").unwrap();
    std::thread::sleep(QUIET);
    assert!(sink.events().is_empty());
}

// ---- `project.json` changed from outside ----

impl Rig {
    fn project_events(&self) -> Vec<Event> {
        self.sink
            .events()
            .into_iter()
            .filter(|e| {
                matches!(
                    e,
                    Event::ProjectChanged { .. } | Event::ProjectFileInvalid { .. }
                )
            })
            .collect()
    }

    fn project_file(&self) -> PathBuf {
        self.root.join(".lazuli/project.json")
    }

    /// Writes `.lazuli/project.json` the way another program does, a temp file and then a rename.
    fn replace_project_file(&self, text: &str) {
        let temp = self.root.join(".lazuli/project.json.incoming");
        fs::write(&temp, text).unwrap();
        fs::rename(&temp, self.project_file()).unwrap();
    }

    fn project_json(&self) -> serde_json::Value {
        serde_json::from_slice(&fs::read(self.project_file()).unwrap()).unwrap()
    }
}

#[test]
fn an_outside_edit_to_labels_and_statuses_is_reloaded_and_reported_once() {
    let r = rig("one\n");
    let mut json = r.project_json();
    json["labels"] = serde_json::json!([{ "name": "Scene", "color": "blue" }]);
    json["statuses"] = serde_json::json!([{ "name": "Draft" }, { "name": "Final" }]);
    r.replace_project_file(&serde_json::to_string_pretty(&json).unwrap());
    wait_until("the reloaded lists", || {
        r.project.lock().unwrap().view(None).labels.len() == 1
    });
    wait_until("project_changed", || !r.project_events().is_empty());
    std::thread::sleep(QUIET);
    let events = r.project_events();
    assert_eq!(events.len(), 1, "{events:?}");
    let Event::ProjectChanged { labels, statuses } = &events[0] else {
        panic!("{events:?}");
    };
    assert_eq!(labels[0].name, "Scene");
    assert_eq!(labels[0].color.as_deref(), Some("blue"));
    assert_eq!(
        statuses.iter().map(|s| s.name.as_str()).collect::<Vec<_>>(),
        ["Draft", "Final"]
    );
    assert_eq!(r.project.lock().unwrap().view(None).statuses.len(), 2);
}

#[test]
fn a_plain_write_in_place_is_reloaded_too() {
    let r = rig("one\n");
    let mut json = r.project_json();
    json["statuses"] = serde_json::json!([{ "name": "Draft" }]);
    fs::write(
        r.project_file(),
        serde_json::to_string_pretty(&json).unwrap(),
    )
    .unwrap();
    wait_until("project_changed", || !r.project_events().is_empty());
    std::thread::sleep(QUIET);
    // A write that truncates first may be read half done, so only the reload is counted.
    let reloads = r
        .project_events()
        .iter()
        .filter(|e| matches!(e, Event::ProjectChanged { .. }))
        .count();
    assert_eq!(reloads, 1, "{:?}", r.project_events());
}

/// An in-place save truncates the file and then writes it, and a re-check can land between the two.
#[test]
fn a_file_caught_empty_in_the_middle_of_a_save_is_not_reported() {
    let r = rig_with("before\n", |o| o.empty_settle = WAIT * 2);
    fs::write(&r.file, "").unwrap();
    r.handle.recheck();
    std::thread::sleep(QUIET);
    assert_eq!(r.changed_texts(), Vec::<String>::new());

    fs::write(&r.file, "after\n").unwrap();
    wait_until("document_changed", || !r.changed().is_empty());
    std::thread::sleep(QUIET);
    assert_eq!(r.changed_texts(), ["after\n"]);
}

#[test]
fn a_file_that_stays_empty_is_reported_once() {
    let r = rig("before\n");
    fs::write(&r.file, "").unwrap();
    wait_until("document_changed", || !r.changed().is_empty());
    r.handle.recheck();
    std::thread::sleep(QUIET);
    assert_eq!(r.changed_texts(), [""]);
}

#[test]
fn a_save_over_a_file_caught_empty_is_a_conflict_that_writes_nothing() {
    let r = rig("before\n");
    let mut project = r.project.lock().unwrap();
    let base = project.document_base_hash().unwrap().to_string();
    fs::write(&r.file, "").unwrap();
    let outcome = project
        .document_save(&r.id, &base, "before\ntyped\n")
        .unwrap();
    assert!(
        matches!(outcome, SaveOutcome::Conflict { .. }),
        "{outcome:?}"
    );
    assert_eq!(fs::read_to_string(&r.file).unwrap(), "");
}

#[test]
fn a_rewrite_with_the_same_content_is_not_reported() {
    let r = rig("one\n");
    let json = r.project_json();
    // The same data in another layout: compact, no final newline.
    r.replace_project_file(&serde_json::to_string(&json).unwrap());
    std::thread::sleep(QUIET);
    assert!(r.project_events().is_empty(), "{:?}", r.project_events());
}

#[test]
fn a_project_json_that_is_newer_or_damaged_leaves_the_open_project_untouched() {
    let r = rig("one\n");
    let before = r.project.lock().unwrap().view(None);

    let mut newer = r.project_json();
    newer["format"] = serde_json::json!(99);
    newer["labels"] = serde_json::json!([{ "name": "Scene" }]);
    r.replace_project_file(&serde_json::to_string_pretty(&newer).unwrap());
    wait_until("the too-new error", || {
        r.project_events().iter().any(|e| {
            matches!(e, Event::ProjectFileInvalid { error } if *error == CoreError::FormatTooNew)
        })
    });

    r.replace_project_file("{ not json");
    wait_until("the damaged error", || {
        r.project_events().iter().any(
            |e| matches!(e, Event::ProjectFileInvalid { error } if *error == CoreError::Damaged),
        )
    });

    let mut bad_list = newer.clone();
    bad_list["format"] = serde_json::json!(1);
    bad_list["labels"] = serde_json::json!("not a list");
    r.replace_project_file(&serde_json::to_string_pretty(&bad_list).unwrap());
    std::thread::sleep(QUIET);

    assert_eq!(r.project.lock().unwrap().view(None), before);
    assert!(r
        .project_events()
        .iter()
        .all(|e| matches!(e, Event::ProjectFileInvalid { .. })));
}

#[test]
fn the_same_bad_file_is_reported_once_and_a_good_file_clears_it() {
    let r = rig("one\n");
    r.replace_project_file("{ not json");
    wait_until("the error", || !r.project_events().is_empty());
    // The file is touched again with the same bytes.
    fs::write(r.project_file(), "{ not json").unwrap();
    std::thread::sleep(QUIET);
    assert_eq!(r.project_events().len(), 1, "{:?}", r.project_events());

    // Once repaired the file is read again, and breaking it the same way is a new report.
    r.replace_project_file(
        "{ \"format\": 1, \"labels\": [], \"statuses\": [{ \"name\": \"Draft\" }] }",
    );
    wait_until("the repair", || {
        r.project.lock().unwrap().view(None).statuses.len() == 1
    });
    r.replace_project_file("{ not json");
    wait_until("the second error", || {
        r.project_events()
            .iter()
            .filter(|e| matches!(e, Event::ProjectFileInvalid { .. }))
            .count()
            == 2
    });
}

#[test]
fn a_binder_write_raises_no_project_event() {
    let r = rig("one\n");
    r.project
        .lock()
        .unwrap()
        .item_create(&MS, None, ItemKind::Document, Some("Second"))
        .unwrap();
    std::thread::sleep(QUIET);
    assert!(r.project_events().is_empty(), "{:?}", r.project_events());
}

#[test]
fn the_format_upgrade_at_open_is_not_reported_as_an_outside_change() {
    let dir = tempfile::tempdir().unwrap();
    let path = Registry::default()
        .create(dir.path(), "Novel")
        .unwrap()
        .root()
        .to_path_buf();
    // The format-1 Project is closed again, then opened by a build whose format is 2.
    let migrations = [Migration::new(1, |_| Ok(()))];
    let OpenOutcome::Opened(project) = Registry::default()
        .open_with(&path, 2, &migrations)
        .unwrap()
    else {
        panic!("not opened");
    };
    assert_eq!(project.view(None).format, 2);
    let project = Arc::new(Mutex::new(*project));
    let sink = Arc::new(RecordingSink::default());
    let _handle = watch(project, sink.clone(), WatchOptions::default()).unwrap();
    std::thread::sleep(Duration::from_millis(500));

    // A watcher that starts after the upgrade write finds the memory equal to the disk.
    let flush = path.join(".lazuli/project.json");
    let text = fs::read_to_string(&flush).unwrap();
    fs::write(&flush, text).unwrap();
    std::thread::sleep(QUIET);
    assert!(
        sink.events().iter().all(|e| !matches!(
            e,
            Event::ProjectChanged { .. } | Event::ProjectFileInvalid { .. }
        )),
        "{:?}",
        sink.events()
    );
}
