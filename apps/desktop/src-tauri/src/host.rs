//! The Tauri side of the shell: real windows and real events.

use crate::dto::{
    BinderDto, CoreErrorDto, LabelDto, MenuActionDto, OpenFailureDto, StatusDto, ThemeDto,
};
use crate::menu::{MenuState, Native};
use crate::native_menu::MenuHandles;
use crate::shell::{Outbox, Shell, ShellEvent, Target, WindowHost};
use crate::window_chrome::{chrome, Kind, ABOUT, OWN_CHROME, SHORTCUTS};
use crate::window_geometry::{place, window_size, Rect};
use lazuli_core::project::{Label, Status};
use lazuli_core::{CoreError, Event};
use serde::{Deserialize, Serialize};
use specta::Type;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
#[cfg(target_os = "linux")]
use std::sync::Arc;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;
use tauri_specta::Event as _;

/// After any reconcile or binder action; the whole tree. Sent to the window that holds the Project.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct BinderChanged {
    pub tree: BinderDto,
}

/// To every window, after any window changes the prefs.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct PrefsChanged {
    pub theme: ThemeDto,
    pub zoom: f64,
}

/// A menu item the UI handles. Sent to the focused window.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct MenuChosen {
    pub action: MenuActionDto,
}

/// The writer picked a folder for a new Project; the UI asks for its name.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
#[serde(rename_all = "camelCase")]
pub struct NewProjectRequested {
    pub parent_dir: String,
}

/// A Project chosen from the menu would not open.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct OpenFailed {
    pub failure: OpenFailureDto,
}

/// The start screen's window now holds a Project.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct ProjectAttached;

/// A menu action failed.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct ActionFailed {
    pub error: CoreErrorDto,
}

/// An outside change to the window's open Document.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct DocumentChanged {
    pub id: String,
    pub text: String,
    pub hash: String,
}

/// The window's open Document vanished.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct DocumentMissing {
    pub id: String,
}

/// Before a close or quit: the UI saves its dirty Document and answers with `flush_done(token, ok)`.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct FlushRequest {
    pub token: u32,
}

/// The window did not answer `flush_request` in time; the UI shows the Save failed dialog.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct FlushTimedOut;

/// `project.json` changed from outside and was reloaded: the Project's whole label and status lists.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct ProjectChanged {
    pub labels: Vec<LabelDto>,
    pub statuses: Vec<StatusDto>,
}

impl ProjectChanged {
    pub fn from_core(labels: &[Label], statuses: &[Status]) -> Self {
        ProjectChanged {
            labels: labels.iter().map(LabelDto::from).collect(),
            statuses: statuses.iter().map(StatusDto::from).collect(),
        }
    }
}

/// `project.json` was changed from outside to something Lazuli can't use; the open Project is untouched.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct ProjectFileInvalid {
    pub error: CoreErrorDto,
}

impl ProjectFileInvalid {
    pub fn from_core(error: CoreError) -> Self {
        ProjectFileInvalid {
            error: error.into(),
        }
    }
}

/// [`text_scale`](crate::window_geometry::text_scale) as GTK last reported it. GTK answers only on the
/// main thread, and windows are made off it too.
pub struct TextScale(AtomicU64);

impl TextScale {
    pub fn new(scale: f64) -> Self {
        TextScale(AtomicU64::new(scale.to_bits()))
    }

    pub fn set(&self, scale: f64) {
        self.0.store(scale.to_bits(), Ordering::Relaxed);
    }

    pub fn get(&self) -> f64 {
        f64::from_bits(self.0.load(Ordering::Relaxed))
    }
}

/// The real windowing system and event bus. With `LAZULI_LOG_EVENTS` set, the document events and flush
/// events are also written to stderr, one line each, so a script can check what the shell sent.
pub struct TauriHost {
    pub app: AppHandle,
}

fn log_events() -> bool {
    std::env::var_os("LAZULI_LOG_EVENTS").is_some()
}

/// Tells the shell when `window`'s web process dies, and when the window loads a page again.
#[cfg(target_os = "linux")]
fn watch_page(app: &tauri::AppHandle, window: &tauri::WebviewWindow) {
    let app = app.clone();
    let label = window.label().to_string();
    let result = window.with_webview(move |webview| {
        use webkit2gtk::{LoadEvent, WebViewExt};
        let view = webview.inner();
        let (lost_app, lost_label) = (app.clone(), label.clone());
        view.connect_web_process_terminated(move |_, _| {
            if let Some(shell) = lost_app.try_state::<Arc<Shell>>() {
                shell.page_lost(&lost_label);
            }
        });
        view.connect_load_changed(move |_, event| {
            if event == LoadEvent::Started {
                if let Some(shell) = app.try_state::<Arc<Shell>>() {
                    shell.page_loaded(&label);
                }
            }
        });
    });
    if let Err(err) = result {
        eprintln!("could not watch the window's web process: {err}");
    }
}

#[cfg(not(target_os = "linux"))]
fn watch_page(_app: &tauri::AppHandle, _window: &tauri::WebviewWindow) {}

/// Runs the webview's own Cut, Copy or Paste on whatever has focus, the same code the native menu ran.
#[cfg(target_os = "linux")]
fn edit_page(window: &tauri::WebviewWindow, kind: Native) {
    let command = match kind {
        Native::Cut => "Cut",
        Native::Copy => "Copy",
        Native::Paste => "Paste",
    };
    let result = window.with_webview(move |webview| {
        use webkit2gtk::WebViewExt;
        webview.inner().execute_editing_command(command);
    });
    if let Err(err) = result {
        eprintln!("could not run {command} in the webview: {err}");
    }
}

/// Windows has no native menu to lose yet; its clipboard items arrive with the Windows build.
#[cfg(not(target_os = "linux"))]
fn edit_page(_window: &tauri::WebviewWindow, _kind: Native) {}

/// A builder for a page of the app with Tauri's drop handler off. While it is on, Tauri replaces
/// WebView2's drop target on Windows and in-page HTML5 drag, which the Binder uses, never reaches the page.
fn page_window<'a>(
    app: &'a AppHandle,
    label: &str,
    page: &str,
) -> WebviewWindowBuilder<'a, tauri::Wry, AppHandle> {
    WebviewWindowBuilder::new(app, label, WebviewUrl::App(page.into())).disable_drag_drop_handler()
}

/// Builds a page window hidden, then shows it. On Linux tao drops the decorations only after a
/// visible window has mapped, so on GNOME Wayland GTK sized it with room for its own title bar,
/// and on GNOME X11 Mutter framed it and Super+drag stopped working.
fn open_window(
    builder: WebviewWindowBuilder<'_, tauri::Wry, AppHandle>,
) -> tauri::Result<tauri::WebviewWindow> {
    if !cfg!(target_os = "linux") {
        return builder.build();
    }
    let window = builder.visible(false).build()?;
    crate::window_corners::follow_compositor(&window);
    window.show()?;
    Ok(window)
}

impl TauriHost {
    /// The size to give a window whose page should be `page` pixels.
    fn window_size(&self, page: (u32, u32)) -> tauri::LogicalSize<f64> {
        let area = self.app.primary_monitor().ok().flatten().map(|monitor| {
            let size = monitor.work_area().size.to_logical(monitor.scale_factor());
            (size.width, size.height)
        });
        let scale = self.app.state::<TextScale>().get();
        let (width, height) = window_size(page, scale, area);
        tauri::LogicalSize::new(f64::from(width), f64::from(height))
    }
}

impl WindowHost for TauriHost {
    fn create_window(&self, label: &str, title: &str, size: Option<(u32, u32)>) {
        let chrome = chrome(Kind::Main, OWN_CHROME);
        let size = self.window_size(size.unwrap_or(chrome.size));
        let mut builder = page_window(&self.app, label, "index.html")
            .title(title)
            .decorations(chrome.decorations)
            .transparent(!chrome.decorations)
            .inner_size(size.width, size.height);
        if let Some(min) = chrome.min_size {
            let min = self.window_size(min);
            builder = builder.min_inner_size(min.width, min.height);
        }
        match open_window(builder) {
            Ok(window) => {
                crate::webview_input::apply(&window);
                watch_page(&self.app, &window);
            }
            Err(err) => eprintln!("could not open window {label}: {err}"),
        }
    }

    fn update_window(&self, label: &str, title: &str, size: Option<(u32, u32)>) {
        if let Some(window) = self.app.get_webview_window(label) {
            let _ = window.set_title(title);
            if let Some(size) = size {
                let _ = window.set_size(self.window_size(size));
            }
            let _ = window.set_focus();
        }
    }

    fn focus(&self, label: &str) {
        if let Some(window) = self.app.get_webview_window(label) {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }

    fn close(&self, label: &str) {
        if let Some(window) = self.app.get_webview_window(label) {
            let _ = window.destroy();
        }
    }

    fn exit(&self) {
        self.app.exit(0);
    }

    fn pick_folder(&self, title: &str) -> Option<PathBuf> {
        self.app
            .dialog()
            .file()
            .set_title(title)
            .blocking_pick_folder()
            .and_then(|path| path.into_path().ok())
    }

    fn home_dir(&self) -> Option<PathBuf> {
        self.app.path().home_dir().ok()
    }

    fn edit(&self, label: &str, kind: Native) {
        if let Some(window) = self.app.get_webview_window(label) {
            edit_page(&window, kind);
        }
    }

    fn allow_project_assets(&self, root: &std::path::Path) {
        if let Err(err) = self.app.asset_protocol_scope().allow_directory(root, true) {
            eprintln!("could not allow the Project's files for images: {err}");
        }
    }

    fn restore_position(&self, label: &str, position: (i32, i32), size: (u32, u32)) {
        let Some(window) = self.app.get_webview_window(label) else {
            return;
        };
        let scale = window.scale_factor().unwrap_or(1.0);
        let monitors: Vec<Rect> = self
            .app
            .available_monitors()
            .unwrap_or_default()
            .iter()
            .map(|m| {
                Rect::new(
                    m.position().x,
                    m.position().y,
                    m.size().width,
                    m.size().height,
                )
            })
            .collect();
        let size = self.window_size(size).to_physical::<u32>(scale);
        let physical = (size.width, size.height);
        if let Some((x, y)) = place(Some(position), physical, &monitors) {
            let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
        }
    }

    fn show_about(&self) {
        if let Some(window) = self.app.get_webview_window(ABOUT) {
            let _ = window.unminimize();
            let _ = window.set_focus();
            return;
        }
        let chrome = chrome(Kind::About, OWN_CHROME);
        let size = self.window_size(chrome.size);
        let builder = page_window(&self.app, ABOUT, "about")
            .title("About Lazuli")
            .decorations(chrome.decorations)
            .transparent(!chrome.decorations)
            .inner_size(size.width, size.height)
            .resizable(false)
            .minimizable(false)
            .maximizable(false);
        if let Err(err) = open_window(builder) {
            eprintln!("could not open the About window: {err}");
        }
    }

    fn show_shortcuts(&self) {
        if let Some(window) = self.app.get_webview_window(SHORTCUTS) {
            let _ = window.unminimize();
            let _ = window.set_focus();
            return;
        }
        let chrome = chrome(Kind::Shortcuts, OWN_CHROME);
        let size = self.window_size(chrome.size);
        let min = self.window_size(chrome.min_size.unwrap_or(chrome.size));
        let builder = page_window(&self.app, SHORTCUTS, "shortcuts")
            .title("Keyboard Shortcuts")
            .decorations(chrome.decorations)
            .transparent(!chrome.decorations)
            .inner_size(size.width, size.height)
            .min_inner_size(min.width, min.height)
            .maximizable(false)
            .minimizable(false);
        if let Err(err) = open_window(builder) {
            eprintln!("could not open the Keyboard Shortcuts window: {err}");
        }
    }

    fn refresh_menu(&self, state: &MenuState) {
        let Some(handles) = self.app.try_state::<MenuHandles>() else {
            return;
        };
        if let Err(err) = handles.apply(&self.app, state) {
            eprintln!("could not update the menu: {err}");
        }
    }
}

impl Outbox for TauriHost {
    fn emit(&self, target: Target, event: Event) {
        let sent = match (event, target) {
            (Event::BinderChanged { tree }, Target::Window(label)) => BinderChanged {
                tree: BinderDto::from(&tree),
            }
            .emit_to(&self.app, label),
            (Event::PrefsChanged { theme, zoom }, _) => PrefsChanged {
                theme: ThemeDto::from(theme),
                zoom,
            }
            .emit(&self.app),
            (Event::Menu { action }, Target::Window(label)) => MenuChosen {
                action: action.into(),
            }
            .emit_to(&self.app, label),
            (Event::DocumentChanged { id, text, hash }, Target::Window(label)) => {
                if log_events() {
                    eprintln!("lazuli-event document_changed id={id} hash={hash}");
                }
                DocumentChanged { id, text, hash }.emit_to(&self.app, label)
            }
            (Event::DocumentMissing { id }, Target::Window(label)) => {
                if log_events() {
                    eprintln!("lazuli-event document_missing id={id}");
                }
                DocumentMissing { id }.emit_to(&self.app, label)
            }
            (Event::FlushRequest { token }, Target::Window(label)) => {
                if log_events() {
                    eprintln!("lazuli-event flush_request token={token}");
                }
                FlushRequest { token }.emit_to(&self.app, label)
            }
            (Event::ProjectChanged { labels, statuses }, Target::Window(label)) => {
                if log_events() {
                    eprintln!("lazuli-event project_changed");
                }
                ProjectChanged::from_core(&labels, &statuses).emit_to(&self.app, label)
            }
            (Event::ProjectFileInvalid { error }, Target::Window(label)) => {
                if log_events() {
                    eprintln!("lazuli-event project_file_invalid");
                }
                ProjectFileInvalid::from_core(error).emit_to(&self.app, label)
            }
            (event, target) => {
                debug_assert!(false, "{event:?} cannot go to {target:?}");
                eprintln!("dropped {event:?}: it cannot go to {target:?}");
                Ok(())
            }
        };
        if let Err(err) = sent {
            eprintln!("could not send an event: {err}");
        }
    }

    fn emit_shell(&self, target: Target, event: ShellEvent) {
        let Target::Window(label) = target else {
            debug_assert!(false, "{event:?} needs a window, not {target:?}");
            eprintln!("dropped {event:?}: it needs a window, not {target:?}");
            return;
        };
        let sent = match event {
            ShellEvent::NewProjectRequested { parent_dir } => {
                NewProjectRequested { parent_dir }.emit_to(&self.app, label)
            }
            ShellEvent::OpenFailed(failure) => OpenFailed { failure }.emit_to(&self.app, label),
            ShellEvent::ProjectAttached => ProjectAttached.emit_to(&self.app, label),
            ShellEvent::ActionFailed { error } => ActionFailed { error }.emit_to(&self.app, label),
            ShellEvent::FlushTimedOut => FlushTimedOut.emit_to(&self.app, label),
        };
        if let Err(err) = sent {
            eprintln!("could not send an event: {err}");
        }
    }
}
