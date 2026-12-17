//! The typed commands the UI calls. Window and Project lifecycle goes through [`Shell`]; Project actions
//! run on the window's Project through [`Shell::with_project`].

use crate::dto::to_u32;
use crate::dto::{
    BinderDto, CoreErrorDto, ItemKindDto, MenuDto, MenuStateDto, NodeDto, OpenFailureDto,
    OpenResultDto, OpenedDto, ParentDto, PrefsDto, ProjectViewDto, ResolveChoiceDto,
    ResolveOutcomeDto, RestorePatchDto, SaveOutcomeDto, SnapshotReasonDto, ThemeDto,
};
use crate::shell::Shell;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::{State, WebviewWindow};

type Shared<'a> = State<'a, Arc<Shell>>;
type Res<T> = Result<T, CoreErrorDto>;

/// The app version, read from the core so the shell and the core never disagree.
#[tauri::command]
pub fn app_version() -> String {
    lazuli_core::VERSION.to_string()
}

/// Makes a Project folder `name` inside `parent_dir` and opens it.
#[tauri::command]
pub async fn project_create(
    window: WebviewWindow,
    shell: Shared<'_>,
    parent_dir: String,
    name: String,
) -> Res<OpenResultDto> {
    Ok(shell.project_create(window.label(), &PathBuf::from(parent_dir), &name)?)
}

/// Opens the Project at `path`.
#[tauri::command]
pub async fn project_open(
    window: WebviewWindow,
    shell: Shared<'_>,
    path: String,
) -> Res<OpenResultDto> {
    Ok(shell.project_open(window.label(), &PathBuf::from(path))?)
}

/// Closes this window's Project, which closes the window. The UI has already saved by now, so this
/// does not flush; the close button and Close Window flush first.
#[tauri::command]
pub async fn project_close(window: WebviewWindow, shell: Shared<'_>) -> Res<()> {
    shell.project_close(window.label());
    Ok(())
}

/// The Project this window holds, or nothing when it is the start screen.
#[tauri::command]
pub async fn window_project(
    window: WebviewWindow,
    shell: Shared<'_>,
) -> Res<Option<ProjectViewDto>> {
    Ok(shell.window_project(window.label()))
}

/// The Projects that failed to reopen at launch. Reading them clears the list.
#[tauri::command]
pub async fn launch_report(shell: Shared<'_>) -> Res<Vec<OpenFailureDto>> {
    Ok(shell.launch_report())
}

/// The in-app menu bar, from the table the macOS menu is also built from.
#[tauri::command]
pub fn menu_table() -> Vec<MenuDto> {
    crate::menu::table()
}

/// What the in-app menu shows in this window: enabled items, the Theme tick and the recent Projects.
#[tauri::command]
pub async fn menu_state(window: WebviewWindow, shell: Shared<'_>) -> Res<MenuStateDto> {
    Ok(MenuStateDto::from(&shell.menu_state_for(window.label())))
}

/// Runs the menu item `id` for this window, from a click or from the item's shortcut.
#[tauri::command]
pub async fn menu_invoke(window: WebviewWindow, shell: Shared<'_>, id: String) -> Res<()> {
    let shell = Arc::clone(&shell);
    let label = window.label().to_string();
    // Pickers and the close flush wait for answers, so the item runs off the async runtime.
    tauri::async_runtime::spawn_blocking(move || shell.menu_invoke_in(&label, &id));
    Ok(())
}

/// The recently opened Projects' paths, newest first.
#[tauri::command]
pub async fn recent_projects(shell: Shared<'_>) -> Res<Vec<String>> {
    Ok(shell.recent_projects())
}

/// Enters or leaves focus mode: full screen. The page hides its own title bar and menus.
#[tauri::command]
pub async fn focus_mode_set(window: WebviewWindow, on: bool) -> Res<()> {
    window.set_fullscreen(on).map_err(|e| {
        CoreErrorDto::from(lazuli_core::CoreError::Io {
            message: e.to_string(),
        })
    })?;
    Ok(())
}

#[tauri::command]
pub async fn prefs_get(shell: Shared<'_>) -> Res<PrefsDto> {
    Ok(shell.prefs_get())
}

/// Changes the theme or zoom for every window.
#[tauri::command]
pub async fn prefs_set(
    shell: Shared<'_>,
    theme: Option<ThemeDto>,
    zoom: Option<f64>,
) -> Res<PrefsDto> {
    Ok(shell.prefs_set(theme, zoom)?)
}

/// Saves what this Project remembers between runs.
#[tauri::command]
pub async fn restore_state_set(
    window: WebviewWindow,
    shell: Shared<'_>,
    patch: RestorePatchDto,
) -> Res<()> {
    Ok(shell.restore_state_set(window.label(), patch)?)
}

#[tauri::command]
pub async fn binder_get(window: WebviewWindow, shell: Shared<'_>) -> Res<BinderDto> {
    Ok(shell.with_project(
        window.label(),
        |p| Ok(BinderDto::from(&p.binder_get())),
        false,
    )?)
}

#[tauri::command]
pub async fn item_create(
    window: WebviewWindow,
    shell: Shared<'_>,
    parent: ParentDto,
    index: Option<u32>,
    kind: ItemKindDto,
    name: Option<String>,
) -> Res<NodeDto> {
    Ok(shell.with_project(
        window.label(),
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
    )?)
}

#[tauri::command]
pub async fn item_rename(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
    name: String,
) -> Res<()> {
    Ok(shell.with_project(window.label(), |p| p.item_rename(&id, &name), true)?)
}

#[tauri::command]
pub async fn item_move(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
    parent: ParentDto,
    index: Option<u32>,
) -> Res<()> {
    Ok(shell.with_project(
        window.label(),
        |p| p.item_move(&id, &parent.into(), index.map(|i| i as usize)),
        true,
    )?)
}

#[tauri::command]
pub async fn item_trash(window: WebviewWindow, shell: Shared<'_>, id: String) -> Res<()> {
    Ok(shell.with_project(window.label(), |p| p.item_trash(&id), true)?)
}

#[tauri::command]
pub async fn item_put_back(window: WebviewWindow, shell: Shared<'_>, id: String) -> Res<()> {
    Ok(shell.with_project(window.label(), |p| p.item_put_back(&id), true)?)
}

/// Removes one top-level Trash Item for good.
#[tauri::command]
pub async fn trash_remove(window: WebviewWindow, shell: Shared<'_>, id: String) -> Res<()> {
    let trasher = shell.trasher();
    Ok(shell.with_project(
        window.label(),
        |p| p.trash_remove(&id, trasher.as_ref()),
        true,
    )?)
}

/// Empties the Trash and returns how many Items went.
#[tauri::command]
pub async fn trash_empty(window: WebviewWindow, shell: Shared<'_>) -> Res<u32> {
    let trasher = shell.trasher();
    Ok(shell.with_project(
        window.label(),
        |p| p.trash_empty(trasher.as_ref()).map(to_u32),
        true,
    )?)
}

/// Reads Document `id`, sets the base from disk and returns its text and hash.
#[tauri::command]
pub async fn document_open(window: WebviewWindow, shell: Shared<'_>, id: String) -> Res<OpenedDto> {
    Ok(shell.with_project(
        window.label(),
        |p| p.document_open(&id).map(Into::into),
        false,
    )?)
}

#[tauri::command]
pub async fn document_save(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
    base_hash: String,
    text: String,
) -> Res<SaveOutcomeDto> {
    Ok(shell.with_project(
        window.label(),
        |p| p.document_save(&id, &base_hash, &text).map(Into::into),
        false,
    )?)
}

#[tauri::command]
pub async fn document_resolve(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
    disk_hash: String,
    mine_text: String,
    choice: ResolveChoiceDto,
) -> Res<ResolveOutcomeDto> {
    Ok(shell.with_project(
        window.label(),
        |p| {
            p.document_resolve(&id, &disk_hash, &mine_text, choice.into())
                .map(Into::into)
        },
        false,
    )?)
}

/// Keeps text only the UI holds as a snapshot of Item `id`.
#[tauri::command]
pub async fn snapshot_write(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
    text: String,
    reason: SnapshotReasonDto,
) -> Res<()> {
    Ok(shell.with_project(
        window.label(),
        |p| p.snapshot_write(&id, &text, reason.into()).map(|_| ()),
        false,
    )?)
}

/// Writes a deleted Document's last text back at its old path.
#[tauri::command]
pub async fn document_recreate(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
) -> Res<OpenedDto> {
    Ok(shell.with_project(
        window.label(),
        |p| p.document_recreate(&id).map(Into::into),
        false,
    )?)
}

/// Closes the window's open Document, so the next one starts from a fresh base.
#[tauri::command]
pub async fn document_close(window: WebviewWindow, shell: Shared<'_>) -> Res<()> {
    Ok(shell.with_project(
        window.label(),
        |p| {
            p.document_close();
            Ok(())
        },
        false,
    )?)
}

/// Where each window's Save a copy last wrote, so Show in folder can reveal only that file.
#[derive(Default)]
pub struct SavedCopies(Mutex<HashMap<String, PathBuf>>);

/// Writes `text` to `dest_path`, for the Save a copy dialog.
#[tauri::command]
pub async fn save_copy(
    window: WebviewWindow,
    shell: Shared<'_>,
    copies: State<'_, SavedCopies>,
    text: String,
    dest_path: String,
) -> Res<()> {
    let dest = PathBuf::from(dest_path);
    shell.with_project(window.label(), |p| p.save_copy(&text, &dest), false)?;
    copies
        .0
        .lock()
        .unwrap()
        .insert(window.label().to_string(), dest);
    Ok(())
}

/// Shows the file this window's Save a copy last wrote in the system file manager. It takes no path,
/// so the page cannot point it at anything else.
#[tauri::command]
pub async fn reveal_saved_copy(window: WebviewWindow, copies: State<'_, SavedCopies>) -> Res<()> {
    let dest = copies.0.lock().unwrap().get(window.label()).cloned();
    let dest = dest.ok_or(CoreErrorDto::NotFound)?;
    tauri_plugin_opener::reveal_item_in_dir(dest).map_err(|e| CoreErrorDto::Io {
        message: e.to_string(),
    })
}

/// The window's answer to `flush_request`: `ok` is false when a save failed.
#[tauri::command]
pub async fn flush_done(shell: Shared<'_>, token: u32, ok: bool) -> Res<()> {
    shell.flush_done(token, ok);
    Ok(())
}
