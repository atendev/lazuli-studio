//! Projects: create, open, close, the format check and the upgrade.
//!
//! What is on disk is in `docs/project-format.md`. Open Projects are tracked by canonical path in a
//! [`Registry`], so a window per Project holds across symlinks and `..` paths.

use crate::app_state::ProjectRestore;
use crate::binder::Binder;
use crate::index::Index;
use crate::journal::LinkReport;
use crate::reconcile::ReconcileReport;
use crate::{atomic, names, CoreError};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

/// The format version this build reads and writes.
pub const CURRENT_FORMAT: u32 = 1;

/// The section folders at the Project root, in binder order.
pub const SECTIONS: [&str; 3] = ["Manuscript", "Research", "Trash"];

pub(crate) const LAZULI_DIR: &str = ".lazuli";
const PROJECT_FILE: &str = "project.json";
pub(crate) const BINDER_FILE: &str = "binder.json";
const INDEX_FILE: &str = "index.json";
const GITIGNORE_FILE: &str = ".gitignore";
const BACKUP_PREFIX: &str = "backup-v";
const SNAPSHOTS_DIR: &str = "snapshots";

const BLANK_BINDER: &str =
    "{\n  \"manuscript\": [],\n  \"research\": [],\n  \"trash\": [],\n  \"missing\": []\n}\n";
const BLANK_INDEX: &str = "{}\n";
const BLANK_GITIGNORE: &str = "index.json\n";

/// A label in the Project's list. `color` is a Palette colour name, or `None` for no colour.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Label {
    pub name: String,
    #[serde(default)]
    pub color: Option<String>,
}

/// A status in the Project's list.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Status {
    pub name: String,
}

/// What a window gets when a Project opens.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ProjectView {
    /// The canonical path of the Project folder.
    pub path: String,
    pub name: String,
    pub format: u32,
    pub labels: Vec<Label>,
    pub statuses: Vec<Status>,
    pub tree: Binder,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub restore: Option<ProjectRestore>,
}

/// The result of asking to open a Project. A second open of the same Project is a normal result, so the
/// shell can bring the existing window forward.
#[derive(Debug)]
pub enum OpenOutcome {
    Opened(Box<Project>),
    AlreadyOpen { path: PathBuf },
}

type MigrationFn = Box<dyn Fn(&Path) -> Result<(), CoreError> + Send + Sync>;

/// One step of a format upgrade, from `from` to `from + 1`.
///
/// `apply` gets the Project's `.lazuli` folder. The framework writes the new `format` number afterwards.
pub struct Migration {
    from: u32,
    apply: MigrationFn,
}

impl Migration {
    pub fn new(
        from: u32,
        apply: impl Fn(&Path) -> Result<(), CoreError> + Send + Sync + 'static,
    ) -> Self {
        Migration {
            from,
            apply: Box::new(apply),
        }
    }
}

/// The Projects open in this process, by canonical path.
#[derive(Debug, Clone, Default)]
pub struct Registry {
    open: Arc<Mutex<HashSet<PathBuf>>>,
}

impl Registry {
    /// The canonical paths of every open Project, in no set order.
    pub fn open_paths(&self) -> Vec<PathBuf> {
        let mut paths: Vec<PathBuf> = self.slots().iter().cloned().collect();
        paths.sort();
        paths
    }

    /// Creates a Project folder named `name` inside `parent_dir` and opens it.
    ///
    /// The marker file is written last, so a crash leaves a plain folder, never a half Project.
    pub fn create(&self, parent_dir: &Path, name: &str) -> Result<Project, CoreError> {
        names::check_name(name)?;
        let parent = fs::canonicalize(parent_dir)?;
        if !parent.is_dir() {
            return Err(CoreError::NotFound);
        }
        let siblings: Vec<String> = fs::read_dir(&parent)?
            .flatten()
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect();
        names::check_free(name, siblings.iter().map(String::as_str))?;

        let root = parent.join(name);
        fs::create_dir(&root).map_err(|err| match err.kind() {
            std::io::ErrorKind::AlreadyExists => CoreError::NameTaken,
            _ => err.into(),
        })?;
        if let Err(err) = write_blank_template(&root) {
            let _ = fs::remove_dir_all(&root);
            return Err(err);
        }
        match self.open(&root)? {
            OpenOutcome::Opened(project) => Ok(*project),
            OpenOutcome::AlreadyOpen { .. } => Err(CoreError::NameTaken),
        }
    }

    /// Opens the Project at `path`, upgrading an older format first.
    pub fn open(&self, path: &Path) -> Result<OpenOutcome, CoreError> {
        self.open_with(path, CURRENT_FORMAT, &[])
    }

    /// [`Registry::open`] with the current format and the upgrade steps given, so upgrades can be tested
    /// before a real second format exists.
    pub fn open_with(
        &self,
        path: &Path,
        current_format: u32,
        migrations: &[Migration],
    ) -> Result<OpenOutcome, CoreError> {
        let root = fs::canonicalize(path)?;
        if !root.join(LAZULI_DIR).join(PROJECT_FILE).is_file() {
            return Err(CoreError::NotAProject);
        }
        if !self.slots().insert(root.clone()) {
            return Ok(OpenOutcome::AlreadyOpen { path: root });
        }
        let mut project = Project {
            registry: self.clone(),
            root: root.clone(),
            format: 0,
            file: Map::new(),
            labels: Vec::new(),
            statuses: Vec::new(),
            binder: Binder::default(),
            index: Index::default(),
            document: None,
            rescue_dir: None,
            report: ReconcileReport::default(),
            link_report: LinkReport::default(),
        };
        project.load(current_format, migrations)?;
        project.recover_journal();
        project.report = project.reconcile()?;
        Ok(OpenOutcome::Opened(Box::new(project)))
    }

    fn slots(&self) -> std::sync::MutexGuard<'_, HashSet<PathBuf>> {
        self.open.lock().unwrap_or_else(|e| e.into_inner())
    }
}

/// An open Project. Dropping it, or calling [`Project::close`], frees its registry slot.
#[derive(Debug)]
pub struct Project {
    registry: Registry,
    pub(crate) root: PathBuf,
    format: u32,
    file: Map<String, Value>,
    labels: Vec<Label>,
    statuses: Vec<Status>,
    pub(crate) binder: Binder,
    pub(crate) index: Index,
    pub(crate) document: Option<crate::document::OpenDocument>,
    pub(crate) rescue_dir: Option<PathBuf>,
    pub(crate) report: ReconcileReport,
    pub(crate) link_report: LinkReport,
}

impl Drop for Project {
    fn drop(&mut self) {
        self.registry.slots().remove(&self.root);
    }
}

impl Project {
    /// The Project folder's canonical path.
    pub fn root(&self) -> &Path {
        &self.root
    }

    /// The Project's name, which is its folder name.
    pub fn name(&self) -> String {
        self.root
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default()
    }

    /// The view a window gets. The caller adds the restore state from the app state.
    pub fn view(&self, restore: Option<ProjectRestore>) -> ProjectView {
        ProjectView {
            path: self.root.to_string_lossy().into_owned(),
            name: self.name(),
            format: self.format,
            labels: self.labels.clone(),
            statuses: self.statuses.clone(),
            tree: self.binder.clone(),
            restore,
        }
    }

    /// Closes the Project so it can be opened again.
    pub fn close(self) {}

    pub(crate) fn lazuli_dir(&self) -> PathBuf {
        self.root.join(LAZULI_DIR)
    }

    fn load(&mut self, current_format: u32, migrations: &[Migration]) -> Result<(), CoreError> {
        let lazuli = self.lazuli_dir();
        let mut file = read_project_file(&lazuli)?;
        let format = file_format(&file)?;
        if format > current_format {
            return Err(CoreError::FormatTooNew);
        }
        read_binder(&lazuli)?;

        if format < current_format {
            let steps = plan_upgrade(format, current_format, migrations)?;
            upgrade(&lazuli, &mut file, format, &steps)?;
        }
        let (labels, statuses) = parse_lists(&file)?;
        let binder = read_binder(&lazuli)?;
        let index = Index::load(&lazuli).unwrap_or_else(|| Index::rebuild(&self.root, &binder));

        let _ = atomic::remove_leftovers(&self.root);
        self.format = file_format(&file)?;
        self.file = file;
        self.labels = labels;
        self.statuses = statuses;
        self.binder = binder;
        self.index = index;
        Ok(())
    }
}

fn write_blank_template(root: &Path) -> Result<(), CoreError> {
    let lazuli = root.join(LAZULI_DIR);
    fs::create_dir(&lazuli)?;
    for section in SECTIONS {
        fs::create_dir(root.join(section))?;
    }
    atomic::write(&lazuli.join(GITIGNORE_FILE), BLANK_GITIGNORE.as_bytes())?;
    atomic::write(&lazuli.join(INDEX_FILE), BLANK_INDEX.as_bytes())?;
    atomic::write(&lazuli.join(BINDER_FILE), BLANK_BINDER.as_bytes())?;
    let mut file = Map::new();
    file.insert("format".into(), Value::from(CURRENT_FORMAT));
    file.insert("labels".into(), Value::Array(Vec::new()));
    file.insert("statuses".into(), Value::Array(Vec::new()));
    write_project_file(&lazuli, &file)
}

fn read_project_file(lazuli: &Path) -> Result<Map<String, Value>, CoreError> {
    let bytes = fs::read(lazuli.join(PROJECT_FILE))?;
    match serde_json::from_slice(&bytes) {
        Ok(Value::Object(map)) => Ok(map),
        _ => Err(CoreError::Damaged),
    }
}

fn write_project_file(lazuli: &Path, file: &Map<String, Value>) -> Result<(), CoreError> {
    let mut text = serde_json::to_string_pretty(file).map_err(|e| CoreError::Io {
        message: e.to_string(),
    })?;
    text.push('\n');
    atomic::write(&lazuli.join(PROJECT_FILE), text.as_bytes())
}

fn file_format(file: &Map<String, Value>) -> Result<u32, CoreError> {
    file.get("format")
        .and_then(Value::as_u64)
        .filter(|n| *n >= 1)
        .map(|n| u32::try_from(n).unwrap_or(u32::MAX))
        .ok_or(CoreError::Damaged)
}

fn parse_lists(file: &Map<String, Value>) -> Result<(Vec<Label>, Vec<Status>), CoreError> {
    fn list<T: serde::de::DeserializeOwned>(
        file: &Map<String, Value>,
        key: &str,
    ) -> Result<Vec<T>, CoreError> {
        match file.get(key) {
            None => Ok(Vec::new()),
            Some(value) => serde_json::from_value(value.clone()).map_err(|_| CoreError::Damaged),
        }
    }
    Ok((list(file, "labels")?, list(file, "statuses")?))
}

fn read_binder(lazuli: &Path) -> Result<Binder, CoreError> {
    let bytes = match fs::read(lazuli.join(BINDER_FILE)) {
        Ok(bytes) => bytes,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Err(CoreError::Damaged),
        Err(err) => return Err(err.into()),
    };
    serde_json::from_slice(&bytes).map_err(|_| CoreError::Damaged)
}

fn plan_upgrade(
    from: u32,
    to: u32,
    migrations: &[Migration],
) -> Result<Vec<&Migration>, CoreError> {
    (from..to)
        .map(|version| {
            migrations
                .iter()
                .find(|m| m.from == version)
                .ok_or(CoreError::Damaged)
        })
        .collect()
}

fn upgrade(
    lazuli: &Path,
    file: &mut Map<String, Value>,
    from: u32,
    steps: &[&Migration],
) -> Result<(), CoreError> {
    let backup = lazuli.join(format!("{BACKUP_PREFIX}{from}"));
    if backup.exists() {
        fs::remove_dir_all(&backup)?;
    }
    if let Err(err) = copy_dir(lazuli, &backup, true) {
        let _ = fs::remove_dir_all(&backup);
        return Err(err);
    }
    let result = run_steps(lazuli, file, steps).and_then(|()| parse_lists(file).map(|_| ()));
    if result.is_err() {
        roll_back(lazuli, &backup)?;
    }
    result
}

fn run_steps(
    lazuli: &Path,
    file: &mut Map<String, Value>,
    steps: &[&Migration],
) -> Result<(), CoreError> {
    for step in steps {
        (step.apply)(lazuli)?;
        file.insert("format".into(), Value::from(step.from + 1));
        write_project_file(lazuli, file)?;
    }
    Ok(())
}

fn is_kept_aside(name: &str) -> bool {
    name == SNAPSHOTS_DIR || name.starts_with(BACKUP_PREFIX)
}

fn roll_back(lazuli: &Path, backup: &Path) -> Result<(), CoreError> {
    for entry in fs::read_dir(lazuli)?.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if is_kept_aside(&name) {
            continue;
        }
        let path = entry.path();
        if entry.file_type()?.is_dir() {
            fs::remove_dir_all(path)?;
        } else {
            fs::remove_file(path)?;
        }
    }
    copy_dir(backup, lazuli, false)?;
    fs::remove_dir_all(backup)?;
    Ok(())
}

/// Copies `from` into `to`. With `top_level_skips`, backups and snapshots at the top of `from` are left out.
fn copy_dir(from: &Path, to: &Path, top_level_skips: bool) -> Result<(), CoreError> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)?.flatten() {
        let name = entry.file_name();
        if top_level_skips && is_kept_aside(&name.to_string_lossy()) {
            continue;
        }
        let kind = entry.file_type()?;
        let target = to.join(&name);
        if kind.is_dir() {
            copy_dir(&entry.path(), &target, false)?;
        } else if kind.is_file() {
            fs::copy(entry.path(), &target)?;
        }
    }
    Ok(())
}
