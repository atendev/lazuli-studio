//! The typed commands the UI calls. Each is a thin wrapper over a [`Shell`] method.

use crate::dto::{
    BinderDto, CoreErrorDto, ItemKindDto, NodeDto, OpenFailureDto, OpenResultDto, ParentDto,
    PrefsDto, ProjectViewDto, RestorePatchDto, ThemeDto,
};
use crate::shell::Shell;
use std::path::PathBuf;
use std::sync::Arc;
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

/// Closes this window's Project, which closes the window.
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

/// The recently opened Projects' paths, newest first.
#[tauri::command]
pub async fn recent_projects(shell: Shared<'_>) -> Res<Vec<String>> {
    Ok(shell.recent_projects())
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
    Ok(shell.binder_get(window.label())?)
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
    Ok(shell.item_create(window.label(), parent, index, kind, name)?)
}

#[tauri::command]
pub async fn item_rename(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
    name: String,
) -> Res<()> {
    Ok(shell.item_rename(window.label(), &id, &name)?)
}

#[tauri::command]
pub async fn item_move(
    window: WebviewWindow,
    shell: Shared<'_>,
    id: String,
    parent: ParentDto,
    index: Option<u32>,
) -> Res<()> {
    Ok(shell.item_move(window.label(), &id, parent, index)?)
}

#[tauri::command]
pub async fn item_trash(window: WebviewWindow, shell: Shared<'_>, id: String) -> Res<()> {
    Ok(shell.item_trash(window.label(), &id)?)
}

#[tauri::command]
pub async fn item_put_back(window: WebviewWindow, shell: Shared<'_>, id: String) -> Res<()> {
    Ok(shell.item_put_back(window.label(), &id)?)
}

/// Empties the Trash and returns how many Items went.
#[tauri::command]
pub async fn trash_empty(window: WebviewWindow, shell: Shared<'_>) -> Res<u32> {
    Ok(shell.trash_empty(window.label())?)
}
