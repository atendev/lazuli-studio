//! App state: `state.json` in the app data folder. Open Projects, recent Projects, prefs and per-Project
//! restore state. It belongs to one machine and never goes in a Project (`docs/project-format.md`).

use crate::{atomic, CoreError};
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::{Map, Value};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

/// The file name inside the app data folder.
pub const STATE_FILE: &str = "state.json";
/// The state format this build writes.
pub const STATE_VERSION: u32 = 1;
/// How many recent Projects are kept.
pub const MAX_RECENT: usize = 10;
/// The zoom range. A zoom outside it is clamped.
pub const ZOOM_RANGE: (f64, f64) = (0.5, 3.0);

/// The window theme. `System` follows the OS.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    #[default]
    System,
    Light,
    Dark,
}

/// Settings shared by every window.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Prefs {
    pub theme: Theme,
    /// Editor text size as a factor; 1.0 is actual size.
    pub zoom: f64,
    #[serde(flatten)]
    extra: Map<String, Value>,
}

impl Default for Prefs {
    fn default() -> Self {
        Prefs {
            theme: Theme::System,
            zoom: 1.0,
            extra: Map::new(),
        }
    }
}

/// A window's size in pixels.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct WindowSize {
    pub width: u32,
    pub height: u32,
}

/// A window's top-left corner in physical pixels on the whole desktop. Negative when a monitor sits left of
/// or above the main one.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct WindowPosition {
    pub x: i32,
    pub y: i32,
}

/// What one Project remembers between runs. Items are stored by id, so renames and moves keep them.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRestore {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub open_item: Option<String>,
    /// UTF-16 code units into the whole file, frontmatter included.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cursor: Option<u64>,
    /// Pixels.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub scroll: Option<f64>,
    /// Item ids and section names (`manuscript`, `research`, `trash`).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub expanded: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub window: Option<WindowSize>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub position: Option<WindowPosition>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub binder_width: Option<f64>,
    #[serde(flatten)]
    extra: Map<String, Value>,
}

/// A change to a Project's restore state. A field left out keeps its value.
///
/// `open_item` can be cleared: `Some(None)` clears it, and in JSON `null` does.
#[derive(Debug, Clone, PartialEq, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestorePatch {
    #[serde(default, deserialize_with = "double_option")]
    pub open_item: Option<Option<String>>,
    #[serde(default)]
    pub cursor: Option<u64>,
    #[serde(default)]
    pub scroll: Option<f64>,
    #[serde(default)]
    pub expanded: Option<Vec<String>>,
    #[serde(default)]
    pub binder_width: Option<f64>,
}

fn double_option<'de, D: Deserializer<'de>>(d: D) -> Result<Option<Option<String>>, D::Error> {
    Option::<String>::deserialize(d).map(Some)
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StateFile {
    version: u32,
    #[serde(default)]
    open_projects: Vec<String>,
    #[serde(default)]
    recent_projects: Vec<String>,
    #[serde(default)]
    projects: BTreeMap<String, ProjectRestore>,
    #[serde(default)]
    prefs: Prefs,
    #[serde(flatten)]
    extra: Map<String, Value>,
}

impl Default for StateFile {
    fn default() -> Self {
        StateFile {
            version: STATE_VERSION,
            open_projects: Vec::new(),
            recent_projects: Vec::new(),
            projects: BTreeMap::new(),
            prefs: Prefs::default(),
            extra: Map::new(),
        }
    }
}

/// The app state, loaded from and saved to one file. Every change is saved at once.
#[derive(Debug)]
pub struct AppState {
    file: PathBuf,
    data: StateFile,
    reset: bool,
    unreadable: Option<String>,
}

impl AppState {
    /// Loads `state.json` from `dir`. A missing file gives defaults. A damaged one gives defaults too, and
    /// [`AppState::was_reset`] says so. A file that exists but cannot be read also gives defaults, but every
    /// save then fails with `Io` instead of overwriting it. Restore entries for paths that no longer hold a Project are dropped.
    pub fn load(dir: &Path) -> AppState {
        let file = dir.join(STATE_FILE);
        let mut unreadable = None;
        let (mut data, reset) = match fs::read(&file) {
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => (StateFile::default(), false),
            Err(err) => {
                unreadable = Some(err.to_string());
                (StateFile::default(), false)
            }
            Ok(bytes) => match serde_json::from_slice::<StateFile>(&bytes) {
                Ok(data) => (data, false),
                Err(_) => (StateFile::default(), true),
            },
        };
        data.projects.retain(|path, _| is_project(Path::new(path)));
        AppState {
            file,
            data,
            reset,
            unreadable,
        }
    }

    /// Whether the file on disk was damaged and has been replaced by defaults.
    pub fn was_reset(&self) -> bool {
        self.reset
    }

    fn save(&mut self) -> Result<(), CoreError> {
        if let Some(message) = &self.unreadable {
            return Err(CoreError::Io {
                message: format!("state.json exists but can't be read: {message}"),
            });
        }
        if let Some(dir) = self.file.parent() {
            fs::create_dir_all(dir)?;
        }
        let mut text = serde_json::to_string_pretty(&self.data).map_err(|e| CoreError::Io {
            message: e.to_string(),
        })?;
        text.push('\n');
        atomic::write(&self.file, text.as_bytes())?;
        self.reset = false;
        Ok(())
    }

    /// The Projects whose windows were open at last quit, in the order they were opened.
    pub fn open_projects(&self) -> Vec<PathBuf> {
        self.data.open_projects.iter().map(PathBuf::from).collect()
    }

    /// Recent Projects, newest first.
    pub fn recent_projects(&self) -> Vec<PathBuf> {
        self.data
            .recent_projects
            .iter()
            .map(PathBuf::from)
            .collect()
    }

    /// Records that a Project's window opened: it joins the open list and moves to the top of the recents.
    pub fn note_opened(&mut self, project: &Path) -> Result<(), CoreError> {
        let key = key_of(project);
        if !self.data.open_projects.contains(&key) {
            self.data.open_projects.push(key.clone());
        }
        self.data.recent_projects.retain(|p| p != &key);
        self.data.recent_projects.insert(0, key);
        self.data.recent_projects.truncate(MAX_RECENT);
        self.save()
    }

    /// Records that a Project's window closed. Do not call it for windows closed by quitting.
    pub fn note_closed(&mut self, project: &Path) -> Result<(), CoreError> {
        let key = key_of(project);
        self.data.open_projects.retain(|p| p != &key);
        self.save()
    }

    /// Drops a Project that failed to reopen from the open list and the recents.
    pub fn forget(&mut self, project: &Path) -> Result<(), CoreError> {
        let key = key_of(project);
        self.data.open_projects.retain(|p| p != &key);
        self.data.recent_projects.retain(|p| p != &key);
        self.save()
    }

    pub fn prefs_get(&self) -> Prefs {
        self.data.prefs.clone()
    }

    /// Sets the theme and zoom that are given and returns the prefs. Zoom is clamped to [`ZOOM_RANGE`]; a
    /// zoom that is not a number is ignored.
    pub fn prefs_set(
        &mut self,
        theme: Option<Theme>,
        zoom: Option<f64>,
    ) -> Result<Prefs, CoreError> {
        if let Some(theme) = theme {
            self.data.prefs.theme = theme;
        }
        if let Some(zoom) = zoom.filter(|z| z.is_finite()) {
            self.data.prefs.zoom = zoom.clamp(ZOOM_RANGE.0, ZOOM_RANGE.1);
        }
        self.save()?;
        Ok(self.data.prefs.clone())
    }

    /// The restore state of a Project, keyed by its canonical path.
    pub fn restore_for(&self, project: &Path) -> Option<ProjectRestore> {
        self.data.projects.get(&key_of(project)).cloned()
    }

    /// Applies a patch to a Project's restore state and saves.
    pub fn restore_state_set(
        &mut self,
        project: &Path,
        patch: RestorePatch,
    ) -> Result<(), CoreError> {
        let entry = self.data.projects.entry(key_of(project)).or_default();
        if let Some(open_item) = patch.open_item {
            entry.open_item = open_item;
        }
        if let Some(cursor) = patch.cursor {
            entry.cursor = Some(cursor);
        }
        if let Some(scroll) = patch.scroll {
            entry.scroll = Some(scroll);
        }
        if let Some(expanded) = patch.expanded {
            entry.expanded = expanded;
        }
        if let Some(width) = patch.binder_width {
            entry.binder_width = Some(width);
        }
        self.save()
    }

    /// Saves a Project window's size.
    pub fn window_size_set(
        &mut self,
        project: &Path,
        width: u32,
        height: u32,
    ) -> Result<(), CoreError> {
        self.data
            .projects
            .entry(key_of(project))
            .or_default()
            .window = Some(WindowSize { width, height });
        self.save()
    }

    /// Saves a Project window's position. The shell checks it against the monitors before it uses it.
    pub fn window_position_set(&mut self, project: &Path, x: i32, y: i32) -> Result<(), CoreError> {
        self.data
            .projects
            .entry(key_of(project))
            .or_default()
            .position = Some(WindowPosition { x, y });
        self.save()
    }
}

fn key_of(path: &Path) -> String {
    fs::canonicalize(path)
        .unwrap_or_else(|_| path.to_path_buf())
        .to_string_lossy()
        .into_owned()
}

fn is_project(path: &Path) -> bool {
    path.join(".lazuli").join("project.json").is_file()
}
