//! Outside changes: one recursive watcher per open Project and one worker that serialises what it sees
//! with the commands. Rules: `docs/core-architecture.md`, "Outside changes" and "Concurrency inside the
//! core".
//!
//! The debouncer (200 ms, which joins an atomic replace's delete and create) feeds a channel. The worker
//! drains it, merges everything queued into one piece of work, then takes the Project's lock, the same one
//! commands take, and runs it: reload `binder.json` if it changed, reconcile, and re-check the open
//! Document. Events are queued, never dropped. The watcher never tells Lazuli's own writes apart by
//! timing: a change counts only when a hash differs from the one Lazuli last read or wrote.

use crate::atomic::is_temp_name;
use crate::binder::Binder;
use crate::events::{Event, EventSink};
use crate::project::{Project, BINDER_FILE, LAZULI_DIR};
use crate::reconcile::{ReconcileReport, RenameHint};
use crate::snapshots::SnapshotReason;
use crate::CoreError;
use notify::{EventKind, RecommendedWatcher, RecursiveMode};
use notify_debouncer_full::notify::event::{ModifyKind, RenameMode};
use notify_debouncer_full::{
    new_debouncer_opt, Config, DebounceEventResult, DebouncedEvent, Debouncer, RecommendedCache,
};
use std::any::Any;
use std::path::{Component, Path, PathBuf};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread::JoinHandle;
use std::time::Duration;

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

/// Starts watching `project`'s folder. The worker takes the same lock as every command, so a save never
/// interleaves with a reconcile.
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

fn lock(project: &Mutex<Project>) -> MutexGuard<'_, Project> {
    project.lock().unwrap_or_else(|e| e.into_inner())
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
}

impl Worker {
    fn run(mut self, rx: &Receiver<Msg>) {
        loop {
            let Ok(first) = rx.recv() else { return };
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
                Relevant::Entry(rel) => {
                    if !content_only || is_markdown(&rel) {
                        work.reconcile = true;
                        work.recheck = true;
                    }
                }
            }
        }
    }

    fn process(&mut self, work: &Work) {
        let mut events = Vec::new();
        let mut report = None;
        {
            let mut project = lock(&self.project);
            if self.options.share_index {
                project.index_reload();
            }
            let mut binder_changed = false;
            if work.binder {
                match project.binder_outside_reload() {
                    Ok(changed) => binder_changed = changed,
                    Err(err) => (self.options.log)(&format!(
                        "binder.json could not be read ({err:?}), so the binder in memory is kept"
                    )),
                }
            }
            if work.reconcile || binder_changed {
                match project.reconcile_with(&work.hints) {
                    Ok(found) => {
                        binder_changed |= found.binder_changed;
                        events.extend(missing_events(&project, &found, &self.options));
                        report = Some(found);
                    }
                    Err(err) => (self.options.log)(&format!("reconcile failed: {err:?}")),
                }
            }
            if binder_changed {
                events.push(Event::BinderChanged {
                    tree: project.binder_get(),
                });
            }
            if work.reconcile || work.recheck {
                events.extend(changed_event(
                    &mut self.notified,
                    &self.options.log,
                    &project,
                ));
            }
        }
        if let (Some(report), Some(on_report)) = (&report, &self.options.on_report) {
            if !report.is_empty() {
                on_report(report);
            }
        }
        for event in events {
            self.sink.emit(event);
        }
    }
}

/// `document_changed` for the open Document when the disk differs from its base, once per distinct
/// change: `notified` remembers the last (base hash, disk hash) sent.
fn changed_event(
    notified: &mut Option<(String, String)>,
    log: &Log,
    project: &Project,
) -> Option<Event> {
    let base = project.document_base_hash()?.to_string();
    match project.document_recheck() {
        Ok(Some(Event::DocumentChanged { id, text, hash })) => {
            let key = (base, hash.clone());
            if notified.as_ref() == Some(&key) {
                return None;
            }
            *notified = Some(key);
            Some(Event::DocumentChanged { id, text, hash })
        }
        Ok(_) => {
            *notified = None;
            None
        }
        Err(err) => {
            log(&format!("the open Document could not be re-read: {err:?}"));
            None
        }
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
    /// A path inside the Project that a reconcile may care about, `/`-separated and Project-relative.
    Entry(String),
}

/// What a changed path means to the watcher, or `None` when it is ignored: temp files, everything under
/// `.lazuli/` except `binder.json` (so sync-conflict copies are left alone), `.git`, and paths outside
/// the Project.
fn classify(root: &Path, path: &Path) -> Option<Relevant> {
    let rel = relative(root, path)?;
    let parts: Vec<&str> = rel.split('/').collect();
    if parts.last().is_some_and(|name| is_temp_name(name)) {
        return None;
    }
    match parts.first().copied() {
        Some(LAZULI_DIR) => {
            (parts.len() == 2 && parts[1] == BINDER_FILE).then_some(Relevant::Binder)
        }
        Some(".git") | None => None,
        Some(_) => Some(Relevant::Entry(rel)),
    }
}

fn is_markdown(rel: &str) -> bool {
    rel.len() > 3 && rel[rel.len() - 3..].eq_ignore_ascii_case(".md")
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
    /// Replaces the hash cache with the one on disk, when there is one.
    pub(crate) fn index_reload(&mut self) {
        if let Some(index) = crate::index::Index::load(&self.lazuli_dir()) {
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
        self.binder = parsed;
        Ok(true)
    }
}
