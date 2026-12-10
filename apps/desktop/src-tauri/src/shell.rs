//! The shell's logic with no window in it: which window holds which Project, launch reopen, second
//! launches, closing and the commands' bodies. The Tauri side (`host`) implements [`WindowHost`] and
//! [`Outbox`], and the integration tests use recording fakes.

use crate::dto::{
    BinderDto, CoreErrorDto, ItemKindDto, NodeDto, OpenFailureDto, OpenResultDto, ParentDto,
    PrefsDto, ProjectViewDto, RestorePatchDto, ThemeDto,
};
use crate::menu::{self, Handler, MenuState};
use lazuli_core::app_state::AppState;
use lazuli_core::binder::Trasher;
use lazuli_core::project::{OpenOutcome, Project, Registry};
use lazuli_core::{CoreError, Event};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard};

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
    /// New Project picked a folder; the UI asks for the name and calls `project_create`.
    NewProjectRequested { parent_dir: String },
    /// A Project chosen from the menu would not open; the UI shows the open failed dialog.
    OpenFailed(OpenFailureDto),
    /// The start screen's window now holds a Project; the UI loads it with `window_project`.
    ProjectAttached,
    /// A menu action failed after the shell started it.
    ActionFailed { error: CoreErrorDto },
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
    /// A native yes/no question. `false` when the writer cancels.
    fn confirm(&self, title: &str, message: &str, ok_label: &str) -> bool;
    /// Makes the menu bar show `state`.
    fn refresh_menu(&self, state: &MenuState);
    /// Opens the About window, or brings it forward when it is already open.
    fn show_about(&self) {}
}

/// The Empty Trash question. A placeholder until the Binder ticket designs the wording.
pub const EMPTY_TRASH_TITLE: &str = "Empty Trash";
pub const EMPTY_TRASH_MESSAGE: &str = "Empty the Trash? Its items move to your system trash.";
pub const EMPTY_TRASH_OK: &str = "Empty Trash";

/// How much Zoom in and Zoom out change the zoom factor.
pub const ZOOM_STEP: f64 = 0.1;

type Shared = Arc<Mutex<Project>>;

struct Entry {
    project: Option<Shared>,
    path: Option<PathBuf>,
    size: Option<(u32, u32)>,
}

#[derive(Default)]
struct Inner {
    windows: BTreeMap<String, Entry>,
    next: u32,
    quitting: bool,
    failures: Vec<OpenFailureDto>,
    focused: Option<String>,
    recents: Vec<String>,
}

enum Placed {
    Here { view: Box<ProjectViewDto> },
    Elsewhere,
    Focused,
}

/// The app's state: open Projects by window, the app state file and the window host.
pub struct Shell {
    registry: Registry,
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
            state: Mutex::new(AppState::load(state_dir)),
            inner: Mutex::new(Inner::default()),
            outbox,
            host,
            trasher,
        }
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
    pub fn second_launch(&self, path: Option<PathBuf>) {
        match path {
            Some(path) => self.open_or_record(&path, None),
            None => {
                let first = lock(&self.inner).windows.keys().next().cloned();
                match first {
                    Some(label) => self.host.focus(&label),
                    None => self.add_start_window(),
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

    fn place_in_window(&self, project: Project, caller: Option<&str>) -> Placed {
        let path = project.root().to_path_buf();
        let restore = lock(&self.state).restore_for(&path);
        let view = ProjectViewDto::from(&project.view(restore.clone()));
        let size = restore.and_then(|r| r.window).map(|w| (w.width, w.height));
        let _ = lock(&self.state).note_opened(&path);
        let title = project.name();
        let entry = |project: Project| Entry {
            project: Some(Arc::new(Mutex::new(project))),
            path: Some(path.clone()),
            size,
        };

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
        if let Some(label) = reuse {
            inner.windows.insert(label.clone(), entry(project));
            drop(inner);
            self.host.update_window(&label, &title, size);
            let here = caller == Some(label.as_str());
            return if here {
                Placed::Here {
                    view: Box::new(view),
                }
            } else {
                self.outbox
                    .emit_shell(Target::Window(label), ShellEvent::ProjectAttached);
                Placed::Elsewhere
            };
        }
        inner.next += 1;
        let label = format!("project-{}", inner.next);
        inner.windows.insert(label.clone(), entry(project));
        drop(inner);
        self.host
            .create_window(&label, &title, Some(size.unwrap_or(DEFAULT_SIZE)));
        Placed::Elsewhere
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
            if let Some((width, height)) = entry.size {
                let _ = state.window_size_set(path, width, height);
            }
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

    /// Quit: every window goes and the open list stays as it is.
    pub fn quit(&self) {
        self.exit_requested();
        self.host.exit();
    }

    /// The app is about to exit by any route (menu, signal, last window). Windows that
    /// close from here on stay in the open list so they reopen next launch.
    pub fn exit_requested(&self) {
        lock(&self.inner).quitting = true;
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
            if !inner.windows.contains_key(label) {
                return;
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
                if let Some(dir) = self.host.pick_folder("Choose where to make the Project") {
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
            Handler::CloseWindow => self.project_close(&window),
            Handler::Quit => self.quit(),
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
