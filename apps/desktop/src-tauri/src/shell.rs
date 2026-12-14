//! The shell's logic with no window in it: which window holds which Project, launch reopen, second
//! launches, closing and the commands' bodies. The Tauri side (`host`) implements [`WindowHost`] and
//! [`Outbox`], and the integration tests use recording fakes.

use crate::dto::{
    BinderDto, CoreErrorDto, ItemKindDto, NodeDto, OpenFailureDto, OpenResultDto, OpenedDto,
    ParentDto, PrefsDto, ProjectViewDto, ResolveChoiceDto, ResolveOutcomeDto, RestorePatchDto,
    SaveOutcomeDto, SnapshotReasonDto, ThemeDto,
};
use crate::menu::{self, Handler, MenuState};
use lazuli_core::app_state::AppState;
use lazuli_core::binder::Trasher;
use lazuli_core::events::EventSink;
use lazuli_core::project::{OpenOutcome, Project, Registry};
use lazuli_core::watch::{watch, WatchHandle, WatchOptions};
use lazuli_core::{CoreError, Event};
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// The label of the start screen's window.
pub const START_LABEL: &str = "main";
/// The size of a window with nothing to restore.
pub const DEFAULT_SIZE: (u32, u32) = (1100, 800);

/// Who gets an event.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Target {
    Window(String),
    All,
}

/// Events only the shell sends, beyond the core's six.
#[derive(Debug, Clone, PartialEq)]
pub enum ShellEvent {
    /// New Project; the UI asks for the name, with `parent_dir` as the starting location, and calls
    /// `project_create`.
    NewProjectRequested { parent_dir: String },
    /// A Project chosen from the menu would not open; the UI shows the open failed dialog.
    OpenFailed(OpenFailureDto),
    /// The start screen's window now holds a Project; the UI loads it with `window_project`.
    ProjectAttached,
    /// A menu action failed after the shell started it.
    ActionFailed { error: CoreErrorDto },
    /// A window did not answer `flush_request` in time. The close or quit stopped, and the UI shows the
    /// Save failed dialog, which has Close anyway.
    FlushTimedOut,
}

/// Where the shell sends events. The Tauri side forwards them to windows.
pub trait Outbox: Send + Sync {
    fn emit(&self, target: Target, event: Event);
    fn emit_shell(&self, target: Target, event: ShellEvent);
}

/// What the shell asks of the windowing system.
pub trait WindowHost: Send + Sync {
    /// Opens a window that loads the app, `size` in logical pixels.
    fn create_window(&self, label: &str, title: &str, size: Option<(u32, u32)>);
    /// Retitles (and resizes) a window the start screen was in.
    fn update_window(&self, label: &str, title: &str, size: Option<(u32, u32)>);
    fn focus(&self, label: &str);
    fn close(&self, label: &str);
    fn exit(&self);
    /// A native folder picker. `None` when the writer cancels.
    fn pick_folder(&self, title: &str) -> Option<PathBuf>;
    /// The writer's home folder, where the New project dialog starts. `None` when the OS names none.
    fn home_dir(&self) -> Option<PathBuf>;
    /// A native yes/no question. `false` when the writer cancels.
    fn confirm(&self, title: &str, message: &str, ok_label: &str) -> bool;
    /// Makes the menu bar show `state`.
    fn refresh_menu(&self, state: &MenuState);
    /// Opens the About window, or brings it forward when it is already open.
    fn show_about(&self) {}
    /// Opens the Keyboard Shortcuts window, or brings it forward when it is already open.
    fn show_shortcuts(&self) {}
    /// Puts a window at the position it was saved at (physical pixels), or centres it on a monitor when
    /// that spot is off every monitor. `size` is the window's logical size. Hosts with no monitors to ask
    /// leave it be.
    fn restore_position(&self, _label: &str, _position: (i32, i32), _size: (u32, u32)) {}
    /// Lets the webview load files under `root` (the open Project's images) through the asset protocol.
    fn allow_project_assets(&self, _root: &Path) {}
}

/// The Empty Trash question, worded by ticket 016.
pub const EMPTY_TRASH_TITLE: &str = "Empty the Trash?";
pub const EMPTY_TRASH_MESSAGE: &str = "The files move to your system trash, so you can still restore them there. Lazuli can't undo this.";
pub const EMPTY_TRASH_OK: &str = "Empty Trash";

/// How much Zoom in and Zoom out change the zoom factor.
pub const ZOOM_STEP: f64 = 0.1;

/// How long a window has to answer `flush_request` before the close or quit stops.
pub const FLUSH_TIMEOUT: Duration = Duration::from_secs(10);

/// Where the answers to `flush_request` land. The `flush_done` command and test stubs call
/// [`FlushBoard::answer`].
#[derive(Default)]
pub struct FlushBoard {
    last: AtomicU64,
    pending: Mutex<HashMap<u64, (String, Sender<bool>)>>,
}

impl FlushBoard {
    fn open(&self, label: &str) -> (u64, Receiver<bool>) {
        let token = self.last.fetch_add(1, Ordering::SeqCst) + 1;
        let (tx, rx) = channel();
        lock(&self.pending).insert(token, (label.to_string(), tx));
        (token, rx)
    }

    fn forget(&self, token: u64) {
        lock(&self.pending).remove(&token);
    }

    /// A window finished its flush: `ok` is false when a save failed. A token nobody waits for (a late
    /// answer after a timeout) is ignored.
    pub fn answer(&self, token: u64, ok: bool) {
        if let Some((_, tx)) = lock(&self.pending).remove(&token) {
            let _ = tx.send(ok);
        }
    }

    /// Stops waiting for `label`: its page is gone, so there is nothing left to save.
    fn release(&self, label: &str) {
        lock(&self.pending).retain(|_, (waiting, tx)| {
            if waiting != label {
                return true;
            }
            let _ = tx.send(true);
            false
        });
    }
}

/// What the event loop does with an exit request.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ExitDecision {
    /// Let the exit go ahead.
    Proceed,
    /// Stop the exit. Windows are saving first, and the app exits itself when they are done.
    Deferred,
}

/// How one window answered a flush.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Flushed {
    Ok,
    Failed,
    TimedOut,
}

/// Forwards what a Project's watcher reports to the window that holds it.
struct WindowSink {
    label: String,
    outbox: Arc<dyn Outbox>,
}

impl EventSink for WindowSink {
    fn emit(&self, event: Event) {
        self.outbox.emit(Target::Window(self.label.clone()), event);
    }
}

type Shared = Arc<Mutex<Project>>;

struct Entry {
    project: Option<Shared>,
    path: Option<PathBuf>,
    size: Option<(u32, u32)>,
    /// The window's top-left corner in physical pixels, when known.
    position: Option<(i32, i32)>,
    /// Watches the Project's folder; dropping it stops the watcher.
    watch: Option<WatchHandle>,
}

#[derive(Default)]
struct Inner {
    windows: BTreeMap<String, Entry>,
    next: u32,
    quitting: bool,
    failures: Vec<OpenFailureDto>,
    focused: Option<String>,
    recents: Vec<String>,
    /// Windows with a flush in flight, so a second close or quit does not start another.
    closing: BTreeSet<String>,
    /// Windows whose web process has died. Nothing can answer a flush for them.
    lost: BTreeSet<String>,
}

enum Placed {
    Here { view: Box<ProjectViewDto> },
    Elsewhere,
    Focused,
}

/// The app's state: open Projects by window, the app state file and the window host.
pub struct Shell {
    registry: Registry,
    state_dir: PathBuf,
    board: Arc<FlushBoard>,
    flush_timeout: Duration,
    watch_options: WatchOptions,
    /// False when the windowing system hides window positions (Wayland), so moves are not recorded.
    window_positions: bool,
    state: Mutex<AppState>,
    inner: Mutex<Inner>,
    outbox: Arc<dyn Outbox>,
    host: Arc<dyn WindowHost>,
    trasher: Arc<dyn Trasher + Send + Sync>,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

impl Shell {
    pub fn new(
        state_dir: &Path,
        host: Arc<dyn WindowHost>,
        outbox: Arc<dyn Outbox>,
        trasher: Arc<dyn Trasher + Send + Sync>,
    ) -> Shell {
        Shell {
            registry: Registry::default(),
            state_dir: state_dir.to_path_buf(),
            board: Arc::new(FlushBoard::default()),
            flush_timeout: FLUSH_TIMEOUT,
            watch_options: WatchOptions::default(),
            window_positions: true,
            state: Mutex::new(AppState::load(state_dir)),
            inner: Mutex::new(Inner::default()),
            outbox,
            host,
            trasher,
        }
    }

    /// Changes how long a window has to answer `flush_request`. The default is [`FLUSH_TIMEOUT`].
    pub fn with_flush_timeout(mut self, timeout: Duration) -> Shell {
        self.flush_timeout = timeout;
        self
    }

    /// Changes how Project folders are watched. The defaults are the product's.
    pub fn with_watch_options(mut self, options: WatchOptions) -> Shell {
        self.watch_options = options;
        self
    }

    /// Says whether the windowing system reports real window positions. The default is yes. On Wayland
    /// the app passes `false`, and `window_moved` then keeps the position that was saved before.
    pub fn with_window_positions(mut self, reported: bool) -> Shell {
        self.window_positions = reported;
        self
    }

    /// Where `flush_done` answers go.
    pub fn flush_board(&self) -> Arc<FlushBoard> {
        self.board.clone()
    }

    /// Reopens every Project that was open at the last quit, plus `extra` (a path from the command line).
    /// A Project that fails shows up in [`Shell::launch_report`]. With nothing open, the start screen shows.
    pub fn launch(&self, extra: Option<PathBuf>) {
        let mut paths = lock(&self.state).open_projects();
        paths.extend(extra);
        for path in paths {
            self.open_or_record(&path, None);
        }
        if lock(&self.inner).windows.is_empty() {
            self.add_start_window();
        }
    }

    /// A second launch, forwarded by the single-instance plugin: open the path, or bring a window forward.
    /// A path that will not open goes to the start window as an open failed message. When no start window
    /// is open, one is made and finds the failure in [`Shell::launch_report`] on load.
    pub fn second_launch(&self, path: Option<PathBuf>) {
        match path {
            Some(path) => self.second_launch_open(&path),
            None => {
                let first = lock(&self.inner).windows.keys().next().cloned();
                match first {
                    Some(label) => self.host.focus(&label),
                    None => self.add_start_window(),
                }
            }
        }
    }

    fn second_launch_open(&self, path: &Path) {
        match self.registry.open(path) {
            Ok(outcome) => {
                self.place_outcome(outcome, None);
            }
            Err(error) => {
                let _ = lock(&self.state).note_closed(path);
                let failure = OpenFailureDto {
                    path: path.to_string_lossy().into_owned(),
                    error: error.into(),
                };
                let start_open = lock(&self.inner).windows.contains_key(START_LABEL);
                if start_open {
                    self.outbox.emit_shell(
                        Target::Window(START_LABEL.to_string()),
                        ShellEvent::OpenFailed(failure),
                    );
                    self.host.focus(START_LABEL);
                } else {
                    lock(&self.inner).failures.push(failure);
                    self.add_start_window();
                }
            }
        }
    }

    fn open_or_record(&self, path: &Path, caller: Option<&str>) {
        let result = self
            .registry
            .open(path)
            .map(|outcome| self.place_outcome(outcome, caller));
        if let Err(error) = result {
            let _ = lock(&self.state).note_closed(path);
            lock(&self.inner).failures.push(OpenFailureDto {
                path: path.to_string_lossy().into_owned(),
                error: error.into(),
            });
        }
    }

    fn add_start_window(&self) {
        {
            let mut inner = lock(&self.inner);
            inner.windows.insert(
                START_LABEL.to_string(),
                Entry {
                    project: None,
                    path: None,
                    size: None,
                    position: None,
                    watch: None,
                },
            );
        }
        self.host
            .create_window(START_LABEL, "Lazuli", Some(DEFAULT_SIZE));
        self.sync_menu();
    }

    /// The Open results the last launch could not open. Reading them clears the list.
    pub fn launch_report(&self) -> Vec<OpenFailureDto> {
        std::mem::take(&mut lock(&self.inner).failures)
    }

    pub fn project_create(
        &self,
        window: &str,
        parent_dir: &Path,
        name: &str,
    ) -> Result<OpenResultDto, CoreError> {
        let project = self.registry.create(parent_dir, name)?;
        Ok(self.result_of(self.place(project, Some(window))))
    }

    pub fn project_open(&self, window: &str, path: &Path) -> Result<OpenResultDto, CoreError> {
        let outcome = self.registry.open(path)?;
        Ok(self.result_of(self.place_outcome(outcome, Some(window))))
    }

    fn result_of(&self, placed: Placed) -> OpenResultDto {
        match placed {
            Placed::Here { view } => OpenResultDto::Opened { view },
            Placed::Elsewhere => OpenResultDto::OpenedInNewWindow,
            Placed::Focused => OpenResultDto::AlreadyOpen,
        }
    }

    fn place_outcome(&self, outcome: OpenOutcome, caller: Option<&str>) -> Placed {
        match outcome {
            OpenOutcome::Opened(project) => self.place(*project, caller),
            OpenOutcome::AlreadyOpen { path } => {
                let label = lock(&self.inner)
                    .windows
                    .iter()
                    .find(|(_, e)| e.path.as_deref() == Some(path.as_path()))
                    .map(|(l, _)| l.clone());
                if let Some(label) = label {
                    self.host.focus(&label);
                }
                Placed::Focused
            }
        }
    }

    /// Puts an opened Project in a window: the start screen's if one is showing (the caller's first), else
    /// a new one.
    fn place(&self, project: Project, caller: Option<&str>) -> Placed {
        let placed = self.place_in_window(project, caller);
        self.sync_menu();
        placed
    }

    fn place_in_window(&self, mut project: Project, caller: Option<&str>) -> Placed {
        let path = project.root().to_path_buf();
        project.set_rescue_dir(Some(self.state_dir.join("rescue")));
        let restore = lock(&self.state).restore_for(&path);
        let view = ProjectViewDto::from(&project.view(restore.clone()));
        let size = restore
            .as_ref()
            .and_then(|r| r.window)
            .map(|w| (w.width, w.height));
        let position = restore
            .as_ref()
            .and_then(|r| r.position)
            .map(|p| (p.x, p.y));
        let _ = lock(&self.state).note_opened(&path);
        self.host.allow_project_assets(&path);
        let title = project.name();

        let mut inner = lock(&self.inner);
        let reuse = caller
            .filter(|c| inner.windows.get(*c).is_some_and(|e| e.project.is_none()))
            .map(str::to_string)
            .or_else(|| {
                inner
                    .windows
                    .iter()
                    .find(|(_, e)| e.project.is_none())
                    .map(|(l, _)| l.clone())
            });
        let reused = reuse.is_some();
        let label = reuse.unwrap_or_else(|| {
            inner.next += 1;
            format!("project-{}", inner.next)
        });
        let shared = Arc::new(Mutex::new(project));
        let watch = self.start_watch(&label, &shared);
        inner.windows.insert(
            label.clone(),
            Entry {
                project: Some(shared),
                path: Some(path),
                size,
                position,
                watch,
            },
        );
        drop(inner);

        if !reused {
            self.host
                .create_window(&label, &title, Some(size.unwrap_or(DEFAULT_SIZE)));
            self.place_window(&label, position, size);
            return Placed::Elsewhere;
        }
        self.host.update_window(&label, &title, size);
        self.place_window(&label, position, size);
        if caller == Some(label.as_str()) {
            Placed::Here {
                view: Box::new(view),
            }
        } else {
            self.outbox
                .emit_shell(Target::Window(label), ShellEvent::ProjectAttached);
            Placed::Elsewhere
        }
    }

    /// Starts the watcher whose events go to window `label`. A Project that cannot be watched still
    /// opens, because the writer can work without outside-change detection.
    fn start_watch(&self, label: &str, project: &Shared) -> Option<WatchHandle> {
        let sink = Arc::new(WindowSink {
            label: label.to_string(),
            outbox: self.outbox.clone(),
        });
        match watch(project.clone(), sink, self.watch_options.clone()) {
            Ok(handle) => Some(handle),
            Err(err) => {
                eprintln!("could not watch the Project in window {label}: {err:?}");
                None
            }
        }
    }

    /// The Project a new window shows, or `None` for the start screen.
    pub fn window_project(&self, window: &str) -> Option<ProjectViewDto> {
        let (project, path) = {
            let inner = lock(&self.inner);
            let entry = inner.windows.get(window)?;
            (entry.project.clone()?, entry.path.clone()?)
        };
        let restore = lock(&self.state).restore_for(&path);
        let view = lock(&project).view(restore);
        Some(ProjectViewDto::from(&view))
    }

    /// Closes the window's Project, which closes the window. Closing the last window quits.
    pub fn project_close(&self, window: &str) {
        self.window_closed(window);
        self.host.close(window);
    }

    /// A window is gone. Its Project is freed, and a window closed on its own is not reopened at launch.
    /// The last window closing quits, and a quit leaves the open list as it was so launch reopens it.
    pub fn window_closed(&self, label: &str) {
        let (entry, last, quitting) = {
            let mut inner = lock(&self.inner);
            inner.lost.remove(label);
            let Some(entry) = inner.windows.remove(label) else {
                return;
            };
            if inner.focused.as_deref() == Some(label) {
                inner.focused = None;
            }
            let last = inner.windows.is_empty();
            if last {
                inner.quitting = true;
            }
            (entry, last, inner.quitting)
        };
        if let Some(path) = &entry.path {
            let mut state = lock(&self.state);
            save_geometry(&mut state, path, entry.size, entry.position);
            if !quitting {
                let _ = state.note_closed(path);
            }
        }
        drop(entry);
        if last {
            self.host.exit();
        } else {
            self.sync_menu();
        }
    }

    /// The window's web process died. Its unsaved text went with it, so closes and quits stop waiting
    /// for that window.
    pub fn page_lost(&self, label: &str) {
        lock(&self.inner).lost.insert(label.to_string());
        self.board.release(label);
    }

    /// The window started loading a page, so it has to flush before it closes again.
    pub fn page_loaded(&self, label: &str) {
        lock(&self.inner).lost.remove(label);
    }

    /// The writer asked to close a window (its close button or Close Window). The window saves first;
    /// it closes only when the save worked. Returns whether it closed.
    pub fn close_requested(&self, label: &str) -> bool {
        if self.bound(label).is_err() {
            self.project_close(label);
            return true;
        }
        if !lock(&self.inner).closing.insert(label.to_string()) {
            return false;
        }
        let answers = self.flush(&[label.to_string()]);
        lock(&self.inner).closing.remove(label);
        if answers.iter().all(|(_, a)| *a == Flushed::Ok) {
            self.project_close(label);
            true
        } else {
            false
        }
    }

    /// Quit: every window saves first, then they all go and the open list stays as it is. One window that
    /// cannot save stops the quit and leaves every window open. Returns whether the app exited.
    pub fn quit(&self) -> bool {
        let labels: Vec<String> = {
            let inner = lock(&self.inner);
            inner
                .windows
                .iter()
                .filter(|(_, e)| e.project.is_some())
                .map(|(l, _)| l.clone())
                .collect()
        };
        {
            let mut inner = lock(&self.inner);
            if labels.iter().any(|l| inner.closing.contains(l)) {
                return false;
            }
            inner.closing.extend(labels.iter().cloned());
        }
        let answers = self.flush(&labels);
        {
            let mut inner = lock(&self.inner);
            for label in &labels {
                inner.closing.remove(label);
            }
        }
        if !answers.iter().all(|(_, a)| *a == Flushed::Ok) {
            return false;
        }
        self.exit_requested();
        self.free_windows();
        self.host.exit();
        true
    }

    /// Frees every window's Project on the quitting thread, so each watcher is joined before the app
    /// exits. The `Destroyed` handler frees them on a detached thread that the exit would not wait for.
    fn free_windows(&self) {
        let entries: Vec<Entry> = {
            let mut inner = lock(&self.inner);
            inner.focused = None;
            std::mem::take(&mut inner.windows).into_values().collect()
        };
        for entry in entries {
            if let Some(path) = &entry.path {
                save_geometry(&mut lock(&self.state), path, entry.size, entry.position);
            }
            drop(entry);
        }
    }

    /// Sends `flush_request` to each window and waits, up to the flush timeout in all, for `flush_done`.
    /// A window that never answers gets `flush_timed_out`, so its Save failed dialog can show instead of
    /// the close hanging. A window that answered `ok: false` already shows that dialog.
    fn flush(&self, labels: &[String]) -> Vec<(String, Flushed)> {
        let waiting: Vec<(String, u64, Receiver<bool>)> = labels
            .iter()
            .map(|label| {
                let (token, rx) = self.board.open(label);
                // Checked after `open`, so a page lost at any moment releases this token.
                if lock(&self.inner).lost.contains(label) {
                    self.board.answer(token, true);
                } else {
                    self.outbox
                        .emit(Target::Window(label.clone()), Event::FlushRequest { token });
                }
                (label.clone(), token, rx)
            })
            .collect();
        let deadline = Instant::now() + self.flush_timeout;
        waiting
            .into_iter()
            .map(|(label, token, rx)| {
                let left = deadline.saturating_duration_since(Instant::now());
                let answer = match rx.recv_timeout(left) {
                    Ok(true) => Flushed::Ok,
                    Ok(false) => Flushed::Failed,
                    Err(_) => {
                        self.board.forget(token);
                        self.outbox
                            .emit_shell(Target::Window(label.clone()), ShellEvent::FlushTimedOut);
                        Flushed::TimedOut
                    }
                };
                (label, answer)
            })
            .collect()
    }

    /// A window answered `flush_request`.
    pub fn flush_done(&self, token: u64, ok: bool) {
        self.board.answer(token, ok);
    }

    /// The event loop asked to exit. `code` is `None` when the system asked (a logout or shutdown, macOS Quit
    /// from the Dock) or the last window went, and `Some` when the shell or the app already chose to exit.
    /// A system request with windows still open is held back and runs the same flush as Quit; the app exits
    /// once every window has saved. If a save fails or times out the app stays up with its Save failed
    /// dialog, and the next request tries again.
    pub fn exit_request(self: &Arc<Shell>, code: Option<i32>, windows_open: bool) -> ExitDecision {
        if code.is_some() || !windows_open {
            self.exit_requested();
            return ExitDecision::Proceed;
        }
        let shell = Arc::clone(self);
        std::thread::spawn(move || {
            shell.quit();
        });
        ExitDecision::Deferred
    }

    /// The app is about to exit by any route (menu, signal, last window). Windows that
    /// close from here on stay in the open list so they reopen next launch.
    pub fn exit_requested(&self) {
        lock(&self.inner).quitting = true;
    }

    /// The window moved (physical pixels). It is saved when the window closes.
    pub fn window_moved(&self, label: &str, x: i32, y: i32) {
        if !self.window_positions {
            return;
        }
        // Windows reports a minimized window at (-32000, -32000); that is not where the writer put it.
        if (x, y) == (-32000, -32000) {
            return;
        }
        if let Some(entry) = lock(&self.inner).windows.get_mut(label) {
            entry.position = Some((x, y));
        }
    }

    /// Moves a restored window to its saved position, when it has one.
    fn place_window(&self, label: &str, position: Option<(i32, i32)>, size: Option<(u32, u32)>) {
        if let Some(position) = position {
            self.host
                .restore_position(label, position, size.unwrap_or(DEFAULT_SIZE));
        }
    }

    /// The window's size changed (logical pixels). It is saved when the window closes.
    pub fn window_resized(&self, label: &str, width: u32, height: u32) {
        if let Some(entry) = lock(&self.inner).windows.get_mut(label) {
            entry.size = Some((width, height));
        }
    }

    pub fn recent_projects(&self) -> Vec<String> {
        lock(&self.state)
            .recent_projects()
            .iter()
            .map(|p| p.to_string_lossy().into_owned())
            .collect()
    }

    pub fn prefs_get(&self) -> PrefsDto {
        PrefsDto::from(&lock(&self.state).prefs_get())
    }

    /// Changes the prefs for every window.
    pub fn prefs_set(
        &self,
        theme: Option<ThemeDto>,
        zoom: Option<f64>,
    ) -> Result<PrefsDto, CoreError> {
        let prefs = lock(&self.state).prefs_set(theme.map(Into::into), zoom)?;
        let dto = PrefsDto::from(&prefs);
        self.outbox.emit(
            Target::All,
            Event::PrefsChanged {
                theme: match ThemeDto::from(prefs.theme) {
                    ThemeDto::System => "system",
                    ThemeDto::Light => "light",
                    ThemeDto::Dark => "dark",
                }
                .to_string(),
                zoom: prefs.zoom,
            },
        );
        self.sync_menu();
        Ok(dto)
    }

    pub fn restore_state_set(&self, window: &str, patch: RestorePatchDto) -> Result<(), CoreError> {
        let (_, path) = self.bound(window)?;
        lock(&self.state).restore_state_set(&path, patch.into())
    }

    fn bound(&self, window: &str) -> Result<(Shared, PathBuf), CoreError> {
        let inner = lock(&self.inner);
        let entry = inner.windows.get(window).ok_or(CoreError::NotFound)?;
        match (&entry.project, &entry.path) {
            (Some(project), Some(path)) => Ok((project.clone(), path.clone())),
            _ => Err(CoreError::NotFound),
        }
    }

    /// Runs `action` on the window's Project under its lock. A binder action sends `binder_changed` to the
    /// window even when it fails, because a failed Empty Trash can still have pruned the tree.
    fn with_project<T>(
        &self,
        window: &str,
        action: impl FnOnce(&mut Project) -> Result<T, CoreError>,
        changes_tree: bool,
    ) -> Result<T, CoreError> {
        let (project, _) = self.bound(window)?;
        let mut project = lock(&project);
        let result = action(&mut project);
        if changes_tree {
            self.outbox.emit(
                Target::Window(window.to_string()),
                Event::BinderChanged {
                    tree: project.binder_get(),
                },
            );
        }
        result
    }

    pub fn binder_get(&self, window: &str) -> Result<BinderDto, CoreError> {
        self.with_project(window, |p| Ok(BinderDto::from(&p.binder_get())), false)
    }

    pub fn item_create(
        &self,
        window: &str,
        parent: ParentDto,
        index: Option<u32>,
        kind: ItemKindDto,
        name: Option<String>,
    ) -> Result<NodeDto, CoreError> {
        self.with_project(
            window,
            |p| {
                let node = p.item_create(
                    &parent.into(),
                    index.map(|i| i as usize),
                    kind.into(),
                    name.as_deref(),
                )?;
                Ok(NodeDto::from(&node))
            },
            true,
        )
    }

    pub fn item_rename(&self, window: &str, id: &str, name: &str) -> Result<(), CoreError> {
        self.with_project(window, |p| p.item_rename(id, name), true)
    }

    pub fn item_move(
        &self,
        window: &str,
        id: &str,
        parent: ParentDto,
        index: Option<u32>,
    ) -> Result<(), CoreError> {
        self.with_project(
            window,
            |p| p.item_move(id, &parent.into(), index.map(|i| i as usize)),
            true,
        )
    }

    pub fn item_trash(&self, window: &str, id: &str) -> Result<(), CoreError> {
        self.with_project(window, |p| p.item_trash(id), true)
    }

    pub fn item_put_back(&self, window: &str, id: &str) -> Result<(), CoreError> {
        self.with_project(window, |p| p.item_put_back(id), true)
    }

    pub fn document_open(&self, window: &str, id: &str) -> Result<OpenedDto, CoreError> {
        self.with_project(window, |p| p.document_open(id).map(Into::into), false)
    }

    pub fn document_save(
        &self,
        window: &str,
        id: &str,
        base_hash: &str,
        text: &str,
    ) -> Result<SaveOutcomeDto, CoreError> {
        self.with_project(
            window,
            |p| p.document_save(id, base_hash, text).map(Into::into),
            false,
        )
    }

    pub fn document_resolve(
        &self,
        window: &str,
        id: &str,
        disk_hash: &str,
        mine_text: &str,
        choice: ResolveChoiceDto,
    ) -> Result<ResolveOutcomeDto, CoreError> {
        self.with_project(
            window,
            |p| {
                p.document_resolve(id, disk_hash, mine_text, choice.into())
                    .map(Into::into)
            },
            false,
        )
    }

    pub fn snapshot_write(
        &self,
        window: &str,
        id: &str,
        text: &str,
        reason: SnapshotReasonDto,
    ) -> Result<(), CoreError> {
        self.with_project(
            window,
            |p| p.snapshot_write(id, text, reason.into()).map(|_| ()),
            false,
        )
    }

    pub fn document_recreate(&self, window: &str, id: &str) -> Result<OpenedDto, CoreError> {
        self.with_project(window, |p| p.document_recreate(id).map(Into::into), false)
    }

    pub fn document_close(&self, window: &str) -> Result<(), CoreError> {
        self.with_project(
            window,
            |p| {
                p.document_close();
                Ok(())
            },
            false,
        )
    }

    pub fn save_copy(&self, window: &str, text: &str, dest: &Path) -> Result<(), CoreError> {
        self.with_project(window, |p| p.save_copy(text, dest), false)
    }

    /// Asks the native confirmation, then empties the Trash. Returns `None` when the writer cancels.
    pub fn trash_empty_ask(&self, window: &str) -> Result<Option<u32>, CoreError> {
        if !self
            .host
            .confirm(EMPTY_TRASH_TITLE, EMPTY_TRASH_MESSAGE, EMPTY_TRASH_OK)
        {
            return Ok(None);
        }
        self.trash_empty(window).map(Some)
    }

    /// Empties the Trash through the shell's trasher and returns how many Items went.
    pub fn trash_empty(&self, window: &str) -> Result<u32, CoreError> {
        let trasher = self.trasher.clone();
        self.with_project(
            window,
            |p| p.trash_empty(trasher.as_ref()).map(crate::dto::to_u32),
            true,
        )
    }
}

/// The menu bar: which window it acts on, what it shows and what its items do.
impl Shell {
    /// A window took focus. Menu items act on the focused window.
    pub fn window_focused(&self, label: &str) {
        {
            let mut inner = lock(&self.inner);
            let Some(entry) = inner.windows.get(label) else {
                return;
            };
            // A file can change while the window is in the background, and some platforms drop those
            // reports, so a regained focus checks the open Document's hash.
            if let Some(handle) = &entry.watch {
                handle.recheck();
            }
            inner.focused = Some(label.to_string());
        }
        self.sync_menu();
    }

    /// The focused window, or the first one when no focus event has arrived yet.
    fn focused_window(&self) -> Option<String> {
        let inner = lock(&self.inner);
        inner
            .focused
            .clone()
            .filter(|l| inner.windows.contains_key(l))
            .or_else(|| inner.windows.keys().next().cloned())
    }

    /// What the menu bar shows for the focused window.
    pub fn menu_state(&self) -> MenuState {
        let has_project = self
            .focused_window()
            .is_some_and(|w| self.bound(&w).is_ok());
        let (theme, recents) = {
            let state = lock(&self.state);
            let recents: Vec<String> = state
                .recent_projects()
                .iter()
                .map(|p| p.to_string_lossy().into_owned())
                .collect();
            (ThemeDto::from(state.prefs_get().theme), recents)
        };
        MenuState {
            has_project,
            theme,
            recents: menu::recent_entries(&recents),
        }
    }

    /// Pushes the current menu state to the window host.
    fn sync_menu(&self) {
        let state = self.menu_state();
        lock(&self.inner).recents = state.recents.iter().map(|r| r.path.clone()).collect();
        self.host.refresh_menu(&state);
    }

    /// Runs the menu item with this id on the focused window. A disabled item does nothing.
    pub fn menu_invoke(&self, id: &str) {
        let Some(window) = self.focused_window() else {
            return;
        };
        let target = Target::Window(window.clone());
        if let Some(index) = menu::recent_index(id) {
            let path = lock(&self.inner).recents.get(index).cloned();
            if let Some(path) = path {
                self.open_from_menu(&PathBuf::from(path), &window);
            }
            return;
        }
        let Some(item) = menu::find(id) else {
            return;
        };
        if item.needs_project && self.bound(&window).is_err() {
            return;
        }
        match item.handler {
            Handler::Ui(action) => self.outbox.emit(target, Event::Menu { action }),
            Handler::NewProject => {
                let dir = self
                    .host
                    .home_dir()
                    .or_else(|| self.host.pick_folder("Choose where to make the Project"));
                if let Some(dir) = dir {
                    self.outbox.emit_shell(
                        target,
                        ShellEvent::NewProjectRequested {
                            parent_dir: dir.to_string_lossy().into_owned(),
                        },
                    );
                }
            }
            Handler::OpenProject => {
                if let Some(dir) = self.host.pick_folder("Open Project") {
                    self.open_from_menu(&dir, &window);
                }
            }
            Handler::CloseWindow => {
                self.close_requested(&window);
            }
            Handler::Quit => {
                self.quit();
            }
            Handler::Theme(theme) => self.menu_prefs(&target, Some(theme), None),
            Handler::ZoomIn => self.menu_zoom(&target, |z| z + ZOOM_STEP),
            Handler::ZoomOut => self.menu_zoom(&target, |z| z - ZOOM_STEP),
            Handler::ZoomReset => self.menu_zoom(&target, |_| 1.0),
            Handler::EmptyTrash => {
                if self
                    .host
                    .confirm(EMPTY_TRASH_TITLE, EMPTY_TRASH_MESSAGE, EMPTY_TRASH_OK)
                {
                    if let Err(error) = self.trash_empty(&window) {
                        self.outbox.emit_shell(
                            target,
                            ShellEvent::ActionFailed {
                                error: error.into(),
                            },
                        );
                    }
                }
            }
            Handler::About => self.host.show_about(),
            Handler::Shortcuts => self.host.show_shortcuts(),
            Handler::Native(_) => {}
        }
    }

    fn menu_zoom(&self, target: &Target, change: impl FnOnce(f64) -> f64) {
        let zoom = lock(&self.state).prefs_get().zoom;
        let next = (change(zoom) * 100.0).round() / 100.0;
        self.menu_prefs(target, None, Some(next));
    }

    fn menu_prefs(&self, target: &Target, theme: Option<ThemeDto>, zoom: Option<f64>) {
        if let Err(error) = self.prefs_set(theme, zoom) {
            self.outbox.emit_shell(
                target.clone(),
                ShellEvent::ActionFailed {
                    error: error.into(),
                },
            );
        }
    }

    /// Opens a Project the writer picked from the menu. A failure goes to the window that asked, and the
    /// path leaves the open list like a failed launch reopen.
    fn open_from_menu(&self, path: &Path, window: &str) {
        match self.registry.open(path) {
            Ok(outcome) => {
                self.place_outcome(outcome, None);
            }
            Err(error) => {
                let _ = lock(&self.state).note_closed(path);
                self.outbox.emit_shell(
                    Target::Window(window.to_string()),
                    ShellEvent::OpenFailed(OpenFailureDto {
                        path: path.to_string_lossy().into_owned(),
                        error: error.into(),
                    }),
                );
            }
        }
    }
}

/// Saves a closing window's size and position. A failed write is not worth stopping a close for.
fn save_geometry(
    state: &mut AppState,
    path: &Path,
    size: Option<(u32, u32)>,
    position: Option<(i32, i32)>,
) {
    if let Some((width, height)) = size {
        let _ = state.window_size_set(path, width, height);
    }
    if let Some((x, y)) = position {
        let _ = state.window_position_set(path, x, y);
    }
}
