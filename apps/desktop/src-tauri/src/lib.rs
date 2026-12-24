//! Lazuli desktop shell. Thin command wrappers over `lazuli-core`.

pub mod commands;
pub mod dto;
pub mod host;
pub mod menu;
pub mod native_menu;
pub mod shell;
#[cfg(unix)]
pub mod signals;
pub mod webview_input;
pub mod window_chrome;
mod window_corners;
pub mod window_geometry;

use host::{
    ActionFailed, BinderChanged, DocumentChanged, DocumentMissing, FlushRequest, FlushTimedOut,
    MenuChosen, NewProjectRequested, OpenFailed, PrefsChanged, ProjectAttached, ProjectChanged,
    ProjectFileInvalid, TauriHost, TextScale,
};
use shell::{ExitDecision, Shell};
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{Manager, WindowEvent};
use tauri_specta::{collect_commands, collect_events, Builder};

/// The type name of GDK's default display, which is the backend GDK really runs (it already took
/// `GDK_BACKEND` into account). `None` off Linux and when there is no display.
#[cfg(target_os = "linux")]
fn gdk_display_type() -> Option<String> {
    use gtk::glib::prelude::ObjectExt;
    gtk::gdk::Display::default().map(|display| display.type_().name().to_string())
}

#[cfg(not(target_os = "linux"))]
fn gdk_display_type() -> Option<String> {
    None
}

#[cfg(target_os = "linux")]
fn screen_text_scale() -> f64 {
    let dpi = gtk::gdk::Screen::default().map_or(-1.0, |screen| screen.resolution());
    window_geometry::text_scale(gdk_display_type().as_deref(), dpi)
}

#[cfg(not(target_os = "linux"))]
fn screen_text_scale() -> f64 {
    1.0
}

/// Keeps [`TextScale`] current when the desktop's text DPI changes while Lazuli runs.
#[cfg(target_os = "linux")]
fn watch_text_scale(app: &tauri::AppHandle) {
    use gtk::glib::prelude::ObjectExt;
    let Some(screen) = gtk::gdk::Screen::default() else {
        return;
    };
    let app = app.clone();
    screen.connect_notify_local(Some("resolution"), move |_, _| {
        app.state::<TextScale>().set(screen_text_scale());
    });
}

#[cfg(not(target_os = "linux"))]
fn watch_text_scale(_app: &tauri::AppHandle) {}

/// Fixed at compile time, so the working directory cannot move it.
#[cfg(any(debug_assertions, test))]
const BINDINGS_PATH: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../src/bindings.ts");

/// The typed commands and events, in one place so the bindings test and the app agree.
pub fn specta_builder() -> Builder<tauri::Wry> {
    Builder::<tauri::Wry>::new()
        .disable_serde_phases()
        .commands(collect_commands![
            commands::app_version,
            commands::project_create,
            commands::project_open,
            commands::project_close,
            commands::window_project,
            commands::launch_report,
            commands::recent_projects,
            commands::prefs_get,
            commands::prefs_set,
            commands::focus_mode_set,
            commands::menu_table,
            commands::menu_state,
            commands::menu_invoke,
            commands::restore_state_set,
            commands::binder_get,
            commands::item_create,
            commands::item_rename,
            commands::item_move,
            commands::item_trash,
            commands::item_put_back,
            commands::trash_remove,
            commands::trash_empty,
            commands::document_open,
            commands::document_save,
            commands::document_resolve,
            commands::snapshot_write,
            commands::document_recreate,
            commands::document_close,
            commands::save_copy,
            commands::reveal_saved_copy,
            commands::flush_done,
        ])
        .events(collect_events![
            BinderChanged,
            PrefsChanged,
            MenuChosen,
            NewProjectRequested,
            OpenFailed,
            ProjectAttached,
            ActionFailed,
            DocumentChanged,
            DocumentMissing,
            FlushRequest,
            FlushTimedOut,
            ProjectChanged,
            ProjectFileInvalid,
        ])
}

/// The first command-line argument that is not a flag, resolved against `cwd`.
pub fn path_argument(args: &[String], cwd: &str) -> Option<PathBuf> {
    let arg = args.iter().skip(1).find(|a| !a.starts_with('-'))?;
    let path = PathBuf::from(arg);
    Some(if path.is_absolute() {
        path
    } else {
        PathBuf::from(cwd).join(path)
    })
}

fn state_dir(app: &tauri::AppHandle) -> PathBuf {
    std::env::var_os("LAZULI_DATA_DIR")
        .map(PathBuf::from)
        .or_else(|| app.path().app_data_dir().ok())
        .unwrap_or_else(|| PathBuf::from("."))
}

/// Starts the app.
pub fn run() {
    #[cfg(unix)]
    signals::block_hangup();
    let builder = specta_builder();

    // A debug binary copied away from its checkout has nowhere to write, so it writes nothing.
    #[cfg(debug_assertions)]
    if std::path::Path::new(BINDINGS_PATH)
        .parent()
        .is_some_and(std::path::Path::is_dir)
    {
        builder
            .export(specta_typescript::Typescript::default(), BINDINGS_PATH)
            .expect("failed to export the typed IPC bindings");
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            if let Some(shell) = app.try_state::<Arc<Shell>>() {
                shell.second_launch(path_argument(&args, &cwd));
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(builder.invoke_handler())
        .on_menu_event(|app, event| {
            if let Some(shell) = app.try_state::<Arc<Shell>>() {
                let shell = Arc::clone(&shell);
                let id = event.id().0.clone();
                // Dialogs block, so the item runs off the main thread.
                std::thread::spawn(move || shell.menu_invoke(&id));
            }
        })
        .on_window_event(|window, event| {
            let Some(shell) = window.try_state::<Arc<Shell>>() else {
                return;
            };
            match event {
                WindowEvent::CloseRequested { api, .. } => {
                    // The window saves first; it closes itself once the flush works out. The wait
                    // blocks, so it runs off the event loop.
                    api.prevent_close();
                    let shell = Arc::clone(&shell);
                    let label = window.label().to_string();
                    std::thread::spawn(move || {
                        shell.close_requested(&label);
                    });
                }
                WindowEvent::Destroyed => {
                    // Freeing the Project joins its watcher, which can wait on a shared index write,
                    // so it stays off the event loop. A window closed through the shell is gone already.
                    let shell = Arc::clone(&shell);
                    let label = window.label().to_string();
                    std::thread::spawn(move || shell.window_closed(&label));
                }
                WindowEvent::Focused(true) => shell.window_focused(window.label()),
                // A full-screen size and position are not where the writer put the window.
                WindowEvent::Resized(_) | WindowEvent::Moved(_)
                    if window.is_fullscreen().unwrap_or(false) => {}
                WindowEvent::Resized(size) => {
                    let logical = size.to_logical::<f64>(window.scale_factor().unwrap_or(1.0));
                    let (width, height) = window_geometry::page_size(
                        (logical.width, logical.height),
                        window.state::<TextScale>().get(),
                    );
                    shell.window_resized(window.label(), width, height);
                }
                WindowEvent::Moved(at) => shell.window_moved(window.label(), at.x, at.y),
                _ => {}
            }
        })
        .setup(move |app| {
            builder.mount_events(app)?;
            // Linux and Windows draw the menus in the page; only macOS keeps the native bar.
            if !window_chrome::OWN_CHROME {
                let (menu, handles) = native_menu::build(app.handle())?;
                app.set_menu(menu)?;
                app.manage(handles);
            }
            app.manage(TextScale::new(screen_text_scale()));
            watch_text_scale(app.handle());
            let host = Arc::new(TauriHost {
                app: app.handle().clone(),
            });
            let shell = Arc::new(
                Shell::new(
                    &state_dir(app.handle()),
                    host.clone(),
                    host,
                    Arc::new(lazuli_core::binder::SystemTrash),
                )
                .with_window_positions(window_geometry::display_reports_position(
                    gdk_display_type().as_deref(),
                )),
            );
            app.manage(shell.clone());
            app.manage(commands::SavedCopies::default());
            #[cfg(unix)]
            if let Err(err) = signals::install(shell.clone()) {
                eprintln!("could not watch SIGTERM: {err}");
            }
            let args: Vec<String> = std::env::args().collect();
            let cwd = std::env::current_dir()
                .map(|p| p.to_string_lossy().into_owned())
                .unwrap_or_default();
            shell.launch(path_argument(&args, &cwd));
            #[cfg(debug_assertions)]
            debug_open_document(&shell);
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Lazuli")
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested { code, api, .. } = event {
                if let Some(shell) = app.try_state::<Arc<Shell>>() {
                    let windows_open = !app.webview_windows().is_empty();
                    if shell.exit_request(code, windows_open) == ExitDecision::Deferred {
                        api.prevent_exit();
                    }
                }
            }
        });
}

/// Debug builds only: `LAZULI_OPEN_DOC=<Document id>` opens that Document in the first window once the
/// Project is open, and `LAZULI_SAVE_DOC=<text>` then saves that text once, so a script can watch the
/// shell's events without a UI. Release builds do not contain this.
#[cfg(debug_assertions)]
fn debug_open_document(shell: &Shell) {
    let Some(id) = std::env::var("LAZULI_OPEN_DOC").ok() else {
        return;
    };
    let window = "project-1";
    match shell.with_project(window, |p| p.document_open(&id), false) {
        Ok(opened) => {
            eprintln!("debug: opened Document {id}");
            if let Ok(text) = std::env::var("LAZULI_SAVE_DOC") {
                let saved = shell.with_project(
                    window,
                    |p| p.document_save(&id, &opened.hash, &text),
                    false,
                );
                eprintln!("debug: saved Document {id}: {saved:?}");
            }
        }
        Err(err) => eprintln!("debug: could not open Document {id}: {err:?}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_bindings_builder_exports() {
        specta_builder()
            .export(specta_typescript::Typescript::default(), BINDINGS_PATH)
            .unwrap();
    }

    #[test]
    fn the_path_argument_skips_flags_and_resolves_against_the_cwd() {
        let args: Vec<String> = ["lazuli", "--flag", "My Book"].map(String::from).to_vec();
        assert_eq!(
            path_argument(&args, "/home/a"),
            Some(PathBuf::from("/home/a/My Book"))
        );
        let none: Vec<String> = vec!["lazuli".into()];
        assert_eq!(path_argument(&none, "/home/a"), None);
    }
}
