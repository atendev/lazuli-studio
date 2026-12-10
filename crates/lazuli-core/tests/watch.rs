//! The watcher. File-watcher timing differs per OS, so every test waits for a settled end state with a
//! generous timeout and never asserts on the order of raw events.

use lazuli_core::binder::{ItemKind, Parent, Section};
use lazuli_core::document::SaveOutcome;
use lazuli_core::events::RecordingSink;
use lazuli_core::project::{Project, Registry};
use lazuli_core::snapshots;
use lazuli_core::watch::{watch, WatchHandle, WatchMode, WatchOptions};
use lazuli_core::Event;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const MS: Parent = Parent::Section(Section::Manuscript);
const WAIT: Duration = Duration::from_secs(30);
/// How long to keep watching for an event that must not come.
const QUIET: Duration = Duration::from_millis(1500);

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
    wait_until("the rename", || {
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
