//! Outside changes: one recursive watcher per open Project and one worker that serialises what it sees
//! with the commands. Rules: `docs/core-architecture.md`, "Outside changes" and "Concurrency inside the
//! core".
//!
//! The debouncer (200 ms, which joins an atomic replace's delete and create) feeds a channel. The worker
//! drains it, merges everything queued into one piece of work, then takes the Project's lock, the same one
//! commands take, and runs it: reload `project.json` and `binder.json` if they changed, reconcile, and re-check the open
//! Document. The reconcile scans the disk with the lock released and applies the result under it, refusing a
//! scan a command made stale. Events are queued, never dropped. The watcher never tells Lazuli's own writes apart by
//! timing: a change counts only when a hash differs from the one Lazuli last read or wrote.

use crate::atomic::is_temp_name;
use crate::binder::Binder;
use crate::events::{Event, EventSink};
use crate::names::has_document_ext;
use crate::project::{Project, ProjectFileChange, BINDER_FILE, LAZULI_DIR, PROJECT_FILE};
use crate::reconcile::{ReconcileReport, RenameHint};
use crate::snapshots::SnapshotReason;
use crate::sync::lock;
use crate::CoreError;
use notify::{EventKind, RecommendedWatcher, RecursiveMode};
use notify_debouncer_full::notify::event::{ModifyKind, RenameMode};
use notify_debouncer_full::{
    new_debouncer_opt, Config, DebounceEventResult, DebouncedEvent, Debouncer, RecommendedCache,
};
use std::any::Any;
use std::path::{Component, Path, PathBuf};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

/// How long the worker waits, at most, for another process's `index.json` write to land behind its file
/// write before it calls the difference an outside edit (only with [`WatchOptions::share_index`]).
const INDEX_SETTLE: Duration = Duration::from_secs(1);
/// How often the worker re-reads `index.json` while it waits.
const INDEX_SETTLE_POLL: Duration = Duration::from_millis(20);
/// How many scans a watcher reconcile makes, the last under the lock.
const RECONCILE_SCANS: usize = 3;

/// How the Project's folder is watched.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WatchMode {
    /// The platform's recursive watcher.
    Native,
    /// A poll every [`WatchOptions::poll_interval`], used when the recursive watcher can't start.
    Poll,
}

type Log = Arc<dyn Fn(&str) + Send + Sync>;
type OnReport = Arc<dyn Fn(&ReconcileReport) + Send + Sync>;

/// What to tune about a watcher. The defaults are the product's.
#[derive(Clone)]
pub struct WatchOptions {
    /// How long the debouncer waits for a file to go quiet; 200 ms.
    pub debounce: Duration,
    /// The poll fallback's period; 2 s.
    pub poll_interval: Duration,
    /// How long the open Document's file must stay empty before that is reported; 1 s. A program that
    /// saves in place empties the file and then writes it, and a read can land between the two.
    pub empty_settle: Duration,
    /// Skip the recursive watcher and poll, as if it could not start.
    pub force_poll: bool,
    /// Reload the hash cache from disk before each piece of work. A watcher in a process that does not
    /// make the Project's writes (the CLI's `watch`) needs it to tell another process's saves from edits.
    pub share_index: bool,
    /// Where one-line notes go (the poll fallback, errors). It writes to stderr by default.
    pub log: Log,
    /// Called with every reconcile report that found something, before its events are emitted.
    pub on_report: Option<OnReport>,
}

impl Default for WatchOptions {
    fn default() -> Self {
        Self {
            debounce: Duration::from_millis(200),
            poll_interval: Duration::from_secs(2),
            empty_settle: Duration::from_secs(1),
            force_poll: false,
            share_index: false,
            log: Arc::new(|line| eprintln!("lazuli watch: {line}")),
            on_report: None,
        }
    }
}

impl std::fmt::Debug for WatchOptions {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("WatchOptions")
            .field("debounce", &self.debounce)
            .field("poll_interval", &self.poll_interval)
            .field("empty_settle", &self.empty_settle)
            .field("force_poll", &self.force_poll)
            .field("share_index", &self.share_index)
            .finish_non_exhaustive()
    }
}

enum Msg {
    Batch(DebounceEventResult),
    Recheck,
    Stop,
}

/// A running watcher. Dropping it stops the watcher and its worker.
pub struct WatchHandle {
    mode: WatchMode,
    tx: Sender<Msg>,
    debouncer: Option<Box<dyn Any + Send>>,
    worker: Option<JoinHandle<()>>,
}

impl WatchHandle {
    /// Whether the recursive watcher or the poll fallback is running.
    pub fn mode(&self) -> WatchMode {
        self.mode
    }

    /// Asks the worker to re-check the open Document's hash, for when its window regains focus. It goes
    /// through the same queue and lock as everything else.
    pub fn recheck(&self) {
        let _ = self.tx.send(Msg::Recheck);
    }
}

impl Drop for WatchHandle {
    fn drop(&mut self) {
        drop(self.debouncer.take());
        let _ = self.tx.send(Msg::Stop);
        if let Some(worker) = self.worker.take() {
            let _ = worker.join();
        }
    }
}

/// Starts watching `project`'s folder. The worker takes the same lock as every command, and applies a
/// reconcile only if no command changed the Project since the scan began.
pub fn watch(
    project: Arc<Mutex<Project>>,
    sink: Arc<dyn EventSink>,
    options: WatchOptions,
) -> Result<WatchHandle, CoreError> {
    let root = lock(&project).root().to_path_buf();
    let (tx, rx) = channel();
    let (debouncer, mode) = start_debouncer(&root, &tx, &options)?;
    let worker = Worker {
        project,
        sink,
        root,
        options,
        notified: None,
        emptied: None,
    };
    let thread = std::thread::Builder::new()
        .name("lazuli-watch".into())
        .spawn(move || worker.run(&rx))
        .map_err(|e| CoreError::Io {
            message: e.to_string(),
        })?;
    Ok(WatchHandle {
        mode,
        tx,
        debouncer: Some(debouncer),
        worker: Some(thread),
    })
}

fn notify_error(err: &notify::Error) -> CoreError {
    CoreError::Io {
        message: err.to_string(),
    }
}

fn start_debouncer(
    root: &Path,
    tx: &Sender<Msg>,
    options: &WatchOptions,
) -> Result<(Box<dyn Any + Send>, WatchMode), CoreError> {
    let config = Config::default().with_timeout(options.debounce);
    let handler = |tx: &Sender<Msg>| {
        let tx = tx.clone();
        move |result: DebounceEventResult| {
            let _ = tx.send(Msg::Batch(result));
        }
    };

    if options.force_poll {
        (options.log)("the recursive watcher is turned off, so the Project is polled");
    } else {
        let started = new_debouncer_opt::<_, RecommendedWatcher, RecommendedCache>(
            config.clone(),
            handler(tx),
            RecommendedCache::new(),
        )
        .and_then(|mut debouncer| {
            debouncer.watch(root, RecursiveMode::Recursive)?;
            Ok(debouncer)
        });
        match started {
            Ok(debouncer) => return Ok((Box::new(debouncer), WatchMode::Native)),
            Err(err) => (options.log)(&format!(
                "the recursive watcher could not start ({err}), so the Project is polled every {} ms",
                options.poll_interval.as_millis()
            )),
        }
    }

    let notify_config = notify::Config::default().with_poll_interval(options.poll_interval);
    let mut debouncer = new_debouncer_opt::<_, notify::PollWatcher, RecommendedCache>(
        config.with_notify_config(notify_config),
        handler(tx),
        RecommendedCache::new(),
    )
    .map_err(|e| notify_error(&e))?;
    debouncer
        .watch(root, RecursiveMode::Recursive)
        .map_err(|e| notify_error(&e))?;
    let debouncer: Debouncer<notify::PollWatcher, RecommendedCache> = debouncer;
    Ok((Box::new(debouncer), WatchMode::Poll))
}

/// Everything the queue held, merged.
#[derive(Default)]
struct Work {
    reconcile: bool,
    binder: bool,
    project_file: bool,
    recheck: bool,
    hints: Vec<RenameHint>,
    stop: bool,
}

struct Worker {
    project: Arc<Mutex<Project>>,
    sink: Arc<dyn EventSink>,
    root: PathBuf,
    options: WatchOptions,
    /// The base hash and the disk hash of the last `document_changed` sent, so one outside edit is
    /// reported once however many times the file system reports it.
    notified: Option<(String, String)>,
    /// The base and disk hashes of an empty read that is being held back, and when it was first seen.
    emptied: Option<((String, String), Instant)>,
}

impl Worker {
    fn run(mut self, rx: &Receiver<Msg>) {
        loop {
            let first = match &self.emptied {
                Some((_, since)) => {
                    let left = self.options.empty_settle.saturating_sub(since.elapsed());
                    match rx.recv_timeout(left) {
                        Ok(msg) => msg,
                        Err(RecvTimeoutError::Timeout) => Msg::Recheck,
                        Err(RecvTimeoutError::Disconnected) => return,
                    }
                }
                None => {
                    let Ok(msg) = rx.recv() else { return };
                    msg
                }
            };
            let mut work = Work::default();
            self.absorb(&mut work, first);
            while let Ok(next) = rx.try_recv() {
                self.absorb(&mut work, next);
            }
            if work.stop {
                return;
            }
            self.process(&work);
        }
    }

    fn absorb(&self, work: &mut Work, msg: Msg) {
        match msg {
            Msg::Stop => work.stop = true,
            Msg::Recheck => work.recheck = true,
            Msg::Batch(Err(errors)) => {
                for err in errors {
                    (self.options.log)(&format!("the watcher reported an error: {err}"));
                }
                work.reconcile = true;
                work.binder = true;
                work.project_file = true;
                work.recheck = true;
            }
            Msg::Batch(Ok(events)) => {
                for event in &events {
                    self.absorb_event(work, event);
                }
            }
        }
    }

    fn absorb_event(&self, work: &mut Work, event: &DebouncedEvent) {
        if matches!(event.kind, EventKind::Access(_)) {
            return;
        }
        let paths: Vec<Option<Relevant>> = event
            .paths
            .iter()
            .map(|p| classify(&self.root, p))
            .collect();

        if let EventKind::Modify(ModifyKind::Name(RenameMode::Both)) = event.kind {
            if let [Some(from), Some(to)] = paths.as_slice() {
                if let (Relevant::Entry(from), Relevant::Entry(to)) = (from, to) {
                    work.hints.push(RenameHint {
                        from: from.clone(),
                        to: to.clone(),
                    });
                }
            }
        }

        let content_only = matches!(
            event.kind,
            EventKind::Modify(ModifyKind::Data(_) | ModifyKind::Metadata(_) | ModifyKind::Any)
        );
        for relevant in paths.into_iter().flatten() {
            match relevant {
                Relevant::Binder => {
                    work.binder = true;
                    work.reconcile = true;
                }
                Relevant::ProjectFile => work.project_file = true,
                Relevant::Entry(rel) => {
                    if !content_only || has_document_ext(&rel) {
                        work.reconcile = true;
                        work.recheck = true;
                    }
                }
            }
        }
    }

    fn process(&mut self, work: &Work) {
        if self.options.share_index && (work.reconcile || work.recheck) {
            settle_shared_index(&self.project, INDEX_SETTLE, INDEX_SETTLE_POLL);
        }
        let mut events = Vec::new();
        let mut report = None;
        let project = Arc::clone(&self.project);
        let mut guard = lock(&project);
        if self.options.share_index {
            guard.index_reload();
        }
        if work.project_file {
            match guard.project_outside_reload() {
                Ok(ProjectFileChange::None) => {}
                Ok(ProjectFileChange::Reloaded) => {
                    let (labels, statuses) = guard.lists();
                    events.push(Event::ProjectChanged { labels, statuses });
                }
                Ok(ProjectFileChange::Rejected(error)) => {
                    events.push(Event::ProjectFileInvalid { error });
                }
                Err(err) => (self.options.log)(&format!(
                    "project.json could not be read ({err:?}), so the Project in memory is kept"
                )),
            }
        }
        let mut binder_changed = false;
        if work.binder {
            match guard.binder_outside_reload() {
                Ok(changed) => binder_changed = changed,
                Err(err) => (self.options.log)(&format!(
                    "binder.json could not be read ({err:?}), so the binder in memory is kept"
                )),
            }
        }
        if work.reconcile || binder_changed {
            // A binder reloaded from disk is reconciled before the lock is released, so no command sees it
            // unreconciled.
            let result;
            (guard, result) = if binder_changed {
                let result = guard.reconcile_with(&work.hints);
                (guard, result)
            } else {
                reconcile_scanning(&project, guard, &work.hints)
            };
            match result {
                Ok(found) => {
                    binder_changed |= found.binder_changed;
                    events.extend(missing_events(&guard, &found, &self.options));
                    report = Some(found);
                }
                Err(err) => (self.options.log)(&format!("reconcile failed: {err:?}")),
            }
        }
        if binder_changed {
            events.push(Event::BinderChanged {
                tree: guard.binder_get(),
            });
        }
        if work.reconcile || work.recheck {
            events.extend(self.changed_event(&guard));
        }
        drop(guard);
        if let (Some(report), Some(on_report)) = (&report, &self.options.on_report) {
            if !report.is_empty() {
                on_report(report);
            }
        }
        for event in events {
            self.sink.emit(event);
        }
    }

    /// `document_changed` for the open Document when the disk differs from its base, once per distinct
    /// change: `notified` remembers the last (base hash, disk hash) sent. An empty file is held in
    /// `emptied` until it has stayed empty for [`WatchOptions::empty_settle`].
    fn changed_event(&mut self, project: &Project) -> Option<Event> {
        let held = self.emptied.take();
        let base = project.document_base_hash()?.to_string();
        match project.document_recheck() {
            Ok(Some(Event::DocumentChanged { id, text, hash })) => {
                let key = (base, hash.clone());
                if self.notified.as_ref() == Some(&key) {
                    return None;
                }
                if text.is_empty() {
                    let since = match held {
                        Some((held_key, since)) if held_key == key => since,
                        _ => Instant::now(),
                    };
                    if since.elapsed() < self.options.empty_settle {
                        self.emptied = Some((key, since));
                        return None;
                    }
                }
                self.notified = Some(key);
                Some(Event::DocumentChanged { id, text, hash })
            }
            Ok(_) => {
                self.notified = None;
                None
            }
            Err(err) => {
                (self.options.log)(&format!("the open Document could not be re-read: {err:?}"));
                None
            }
        }
    }
}

/// Reconciles by scanning the disk without the lock and applying the result under it. The apply refuses
/// a scan made before a command changed the Project, and the scan is redone. After `RECONCILE_SCANS - 1`
/// refused or failed scans, the last attempt reconciles under the lock, so a busy UI cannot starve the
/// watcher. Returns with the lock held, so the caller's events follow the apply without a gap.
fn reconcile_scanning<'a>(
    project: &'a Mutex<Project>,
    mut guard: MutexGuard<'a, Project>,
    hints: &[RenameHint],
) -> (MutexGuard<'a, Project>, Result<ReconcileReport, CoreError>) {
    let mut snapshot = guard.reconcile_snapshot();
    for _ in 1..RECONCILE_SCANS {
        drop(guard);
        let scanned = snapshot.scan(hints);
        guard = lock(project);
        if let Ok(scanned) = scanned {
            match guard.reconcile_apply(scanned) {
                Ok(Some(report)) => return (guard, Ok(report)),
                Ok(None) => {}
                Err(err) => return (guard, Err(err)),
            }
        }
        snapshot = guard.reconcile_snapshot();
    }
    let result = guard.reconcile_with(hints);
    (guard, result)
}

/// Gives another Lazuli process time to finish a save before its file is read as an outside edit.
/// A save writes the file, then `index.json`, so for a moment the file's hash is ahead of the cache. This
/// re-reads the cache from disk until no recorded hash differs from its file, or `limit` has passed. A
/// real outside edit never touches the cache, so it is reported after `limit`. The lock is not held
/// while waiting.
fn settle_shared_index(project: &Mutex<Project>, limit: Duration, poll: Duration) {
    let deadline = Instant::now() + limit;
    loop {
        {
            let mut project = lock(project);
            project.index_reload();
            if !project.index_disagrees_with_disk() {
                return;
            }
        }
        if Instant::now() >= deadline {
            return;
        }
        std::thread::sleep(poll);
    }
}

/// `document_missing` for the open Document when this reconcile lost it, after writing its `deleted`
/// snapshot from the base text.
fn missing_events(
    project: &Project,
    report: &ReconcileReport,
    options: &WatchOptions,
) -> Vec<Event> {
    let Some(open) = project.document_id() else {
        return Vec::new();
    };
    if !report.missing.iter().any(|m| m.id == open) {
        return Vec::new();
    }
    if let Err(err) = project.snapshot_base(open, SnapshotReason::Deleted) {
        (options.log)(&format!(
            "the deleted snapshot could not be written: {err:?}"
        ));
    }
    vec![Event::DocumentMissing {
        id: open.to_string(),
    }]
}

enum Relevant {
    /// `.lazuli/binder.json`.
    Binder,
    /// `.lazuli/project.json`.
    ProjectFile,
    /// A path inside the Project that a reconcile may care about, `/`-separated and Project-relative.
    Entry(String),
}

/// What a changed path means to the watcher, or `None` when it is ignored: temp files, everything under
/// `.lazuli/` except `binder.json` and `project.json` (so sync-conflict copies are left alone), `.git`, and paths outside
/// the Project.
fn classify(root: &Path, path: &Path) -> Option<Relevant> {
    let rel = relative(root, path)?;
    let parts: Vec<&str> = rel.split('/').collect();
    if parts.last().is_some_and(|name| is_temp_name(name)) {
        return None;
    }
    match parts.first().copied() {
        Some(LAZULI_DIR) => {
            if parts.len() != 2 {
                None
            } else if parts[1] == BINDER_FILE {
                Some(Relevant::Binder)
            } else if parts[1] == PROJECT_FILE {
                Some(Relevant::ProjectFile)
            } else {
                None
            }
        }
        Some(".git") | None => None,
        Some(_) => Some(Relevant::Entry(rel)),
    }
}

/// The Project-relative path with `/` separators. A path a platform reports in another spelling than the
/// Project's canonical root (a `\\?\` prefix, a symlinked temp folder) is canonicalised through its
/// parent, since the file itself may already be gone.
fn relative(root: &Path, path: &Path) -> Option<String> {
    let stripped = path
        .strip_prefix(root)
        .ok()
        .map(Path::to_path_buf)
        .or_else(|| {
            let parent = path.parent()?.canonicalize().ok()?;
            let full = parent.join(path.file_name()?);
            full.strip_prefix(root).ok().map(Path::to_path_buf)
        })?;
    let parts: Vec<String> = stripped
        .components()
        .filter_map(|c| match c {
            Component::Normal(part) => Some(part.to_string_lossy().into_owned()),
            _ => None,
        })
        .collect();
    (!parts.is_empty()).then(|| parts.join("/"))
}

impl Project {
    /// Whether a file Item's bytes hash differently from the hash the cache records for it.
    pub(crate) fn index_disagrees_with_disk(&self) -> bool {
        self.index
            .disagrees_with(&crate::index::Index::rebuild(&self.root, &self.binder))
    }

    /// Replaces the hash cache with the one on disk, when there is one.
    pub(crate) fn index_reload(&mut self) {
        if let Some(index) = crate::index::Index::load(&self.lazuli_dir()) {
            self.bump_rev();
            self.index = index;
        }
    }

    /// Reads `binder.json` again. A binder that differs from the one in memory replaces it, and this
    /// returns `true`; the caller reconciles next. One that can't be parsed leaves the memory alone (the
    /// next binder change writes it out again); a missing file does the same.
    pub(crate) fn binder_outside_reload(&mut self) -> Result<bool, CoreError> {
        let bytes = match std::fs::read(self.lazuli_dir().join(BINDER_FILE)) {
            Ok(bytes) => bytes,
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(false),
            Err(err) => return Err(err.into()),
        };
        let parsed: Binder = serde_json::from_slice(&bytes).map_err(|_| CoreError::Damaged)?;
        if parsed == self.binder {
            return Ok(false);
        }
        self.bump_rev();
        self.binder = parsed;
        Ok(true)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::binder::{ItemKind, Parent, Section};
    use crate::index::{hash_bytes, Index};
    use crate::project::Registry;
    use std::fs;

    const MS: Parent = Parent::Section(Section::Manuscript);

    /// A Project whose one Document `Chapter` is on disk with `one\n` and recorded in the cache.
    fn project() -> (tempfile::TempDir, Arc<Mutex<Project>>, PathBuf, String) {
        let dir = tempfile::tempdir().unwrap();
        let mut project = Registry::default().create(dir.path(), "Novel").unwrap();
        let node = project
            .item_create(&MS, None, ItemKind::Document, Some("Chapter"))
            .unwrap();
        let file = project.root().join("Manuscript").join(&node.name);
        fs::write(&file, "one\n").unwrap();
        project.reconcile().unwrap();
        (dir, Arc::new(Mutex::new(project)), file, node.id)
    }

    /// What another Lazuli process does after writing the file: record the new hash in `index.json`.
    fn record(project: &Mutex<Project>, id: &str, bytes: &[u8]) {
        let dir = lock(project).lazuli_dir();
        let mut index = Index::load(&dir).unwrap();
        index.set(id, hash_bytes(bytes));
        index.save(&dir).unwrap();
    }

    #[test]
    fn a_file_ahead_of_the_cache_agrees_once_the_cache_lands() {
        let (_dir, project, file, id) = project();
        assert!(!lock(&project).index_disagrees_with_disk());

        fs::write(&file, "two\n").unwrap();
        assert!(lock(&project).index_disagrees_with_disk());

        record(&project, &id, b"two\n");
        let mut project = lock(&project);
        assert!(project.index_disagrees_with_disk(), "memory is still stale");
        project.index_reload();
        assert!(!project.index_disagrees_with_disk());
    }

    #[test]
    fn settling_waits_for_a_cache_write_that_lands_late() {
        let (_dir, project, file, id) = project();
        fs::write(&file, "two\n").unwrap();
        let late = {
            let project = Arc::clone(&project);
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(150));
                record(&project, &id, b"two\n");
            })
        };
        settle_shared_index(&project, Duration::from_secs(30), Duration::from_millis(5));
        assert!(!lock(&project).index_disagrees_with_disk());
        late.join().unwrap();

        let report = lock(&project).reconcile().unwrap();
        assert!(report.edited.is_empty(), "{report:?}");
    }

    #[test]
    fn an_outside_edit_that_never_reaches_the_cache_is_still_an_edit() {
        let (_dir, project, file, _id) = project();
        fs::write(&file, "two\n").unwrap();
        let started = Instant::now();
        settle_shared_index(
            &project,
            Duration::from_millis(100),
            Duration::from_millis(5),
        );
        assert!(started.elapsed() >= Duration::from_millis(100));

        let mut project = lock(&project);
        assert!(project.index_disagrees_with_disk());
        let report = project.reconcile().unwrap();
        assert_eq!(report.edited.len(), 1, "{report:?}");
    }
}
