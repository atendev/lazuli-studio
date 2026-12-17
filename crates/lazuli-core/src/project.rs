//! Projects: create, open, close, the format check and the upgrade.
//!
//! What is on disk is in `docs/project-format.md`. Open Projects are tracked by canonical path in a
//! [`Registry`], so a window per Project holds across symlinks and `..` paths.

use crate::app_state::ProjectRestore;
use crate::binder::Binder;
use crate::index::{hash_bytes, Index};
use crate::journal::LinkReport;
use crate::reconcile::ReconcileReport;
use crate::sync::lock;
use crate::{atomic, names, CoreError};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

/// The format version this build reads and writes.
pub const CURRENT_FORMAT: u32 = 1;

/// The section folders at the Project root, in binder order.
pub const SECTIONS: [&str; 3] = ["Manuscript", "Research", "Trash"];

pub(crate) const LAZULI_DIR: &str = ".lazuli";
pub(crate) const PROJECT_FILE: &str = "project.json";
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

/// What reading `project.json` again found while the Project is open.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum ProjectFileChange {
    /// The same data as in memory, a file that is gone, or a bad file already reported.
    None,
    /// Different data that Lazuli can use; it replaced the one in memory.
    Reloaded,
    /// A file Lazuli can't use; the memory is kept.
    Rejected(CoreError),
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
            rejected_project_file: None,
            binder: Binder::default(),
            index: Index::default(),
            document: None,
            rescue_dir: None,
            report: ReconcileReport::default(),
            link_report: LinkReport::default(),
            rewrite_probe: None,
            rev: AtomicU64::new(0),
        };
        project.load(current_format, migrations)?;
        project.recover_journal();
        project.report = project.reconcile()?;
        Ok(OpenOutcome::Opened(Box::new(project)))
    }

    fn slots(&self) -> std::sync::MutexGuard<'_, HashSet<PathBuf>> {
        lock(&self.open)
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
    /// The hash of the last `project.json` the watcher refused, so the same bad file is reported once.
    rejected_project_file: Option<String>,
    pub(crate) binder: Binder,
    pub(crate) index: Index,
    pub(crate) document: Option<crate::document::OpenDocument>,
    pub(crate) rescue_dir: Option<PathBuf>,
    pub(crate) report: ReconcileReport,
    pub(crate) link_report: LinkReport,
    pub(crate) rewrite_probe: Option<crate::journal::RewriteProbe>,
    /// Counts every write to the binder, the hash cache or a Document's bytes, so a reconcile scan made
    /// before one can tell it went stale even when the values came back to what the scan saw.
    rev: AtomicU64,
}

impl Drop for Project {
    fn drop(&mut self) {
        self.registry.slots().remove(&self.root);
    }
}

impl Project {
    pub(crate) fn bump_rev(&self) {
        self.rev.fetch_add(1, Ordering::Relaxed);
    }

    pub(crate) fn rev(&self) -> u64 {
        self.rev.load(Ordering::Relaxed)
    }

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

    /// Reads `project.json` again, for the watcher. Data equal to the data in memory is no change, so
    /// Lazuli's own writes (which update the memory first) and a reformat are never reported. A file that
    /// differs is checked as at open: a `format` above the loaded one is `FormatTooNew`, and a lower one,
    /// a file that isn't a JSON object or a list that doesn't parse is `Damaged`. Unknown keys are kept in
    /// the data that replaces the memory. A missing file leaves the memory alone, as `binder.json` does.
    pub(crate) fn project_outside_reload(&mut self) -> Result<ProjectFileChange, CoreError> {
        let bytes = match fs::read(self.lazuli_dir().join(PROJECT_FILE)) {
            Ok(bytes) => bytes,
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
                return Ok(ProjectFileChange::None)
            }
            Err(err) => return Err(err.into()),
        };
        let hash = hash_bytes(&bytes);
        let checked = match serde_json::from_slice(&bytes) {
            Ok(Value::Object(file)) => self.check_outside_file(file),
            _ => Err(CoreError::Damaged),
        };
        match checked {
            Ok(None) => {
                self.rejected_project_file = None;
                Ok(ProjectFileChange::None)
            }
            Ok(Some((file, labels, statuses))) => {
                self.rejected_project_file = None;
                self.file = file;
                self.labels = labels;
                self.statuses = statuses;
                Ok(ProjectFileChange::Reloaded)
            }
            Err(_) if self.rejected_project_file.as_deref() == Some(hash.as_str()) => {
                Ok(ProjectFileChange::None)
            }
            Err(err) => {
                self.rejected_project_file = Some(hash);
                Ok(ProjectFileChange::Rejected(err))
            }
        }
    }

    /// `None` when `file` equals the data in memory, else the data to load.
    #[allow(clippy::type_complexity)]
    fn check_outside_file(
        &self,
        file: Map<String, Value>,
    ) -> Result<Option<(Map<String, Value>, Vec<Label>, Vec<Status>)>, CoreError> {
        if file == self.file {
            return Ok(None);
        }
        let format = file_format(&file)?;
        if format > self.format {
            return Err(CoreError::FormatTooNew);
        }
        if format < self.format {
            return Err(CoreError::Damaged);
        }
        let (labels, statuses) = parse_lists(&file)?;
        Ok(Some((file, labels, statuses)))
    }

    /// The label and status lists in memory.
    pub(crate) fn lists(&self) -> (Vec<Label>, Vec<Status>) {
        (self.labels.clone(), self.statuses.clone())
    }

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
        self.bump_rev();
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

#[cfg(test)]
mod outside_reload_tests {
    use super::*;

    fn open_project() -> (tempfile::TempDir, Project) {
        let dir = tempfile::tempdir().unwrap();
        let project = Registry::default().create(dir.path(), "Novel").unwrap();
        (dir, project)
    }

    fn write(project: &Project, text: &str) {
        fs::write(project.lazuli_dir().join(PROJECT_FILE), text).unwrap();
    }

    #[test]
    fn a_newer_file_keeps_unknown_keys_and_replaces_the_lists() {
        let (_dir, mut project) = open_project();
        write(
            &project,
            r#"{ "format": 1, "labels": [{ "name": "Scene" }], "statuses": [], "targets": { "words": 5 } }"#,
        );
        assert_eq!(
            project.project_outside_reload().unwrap(),
            ProjectFileChange::Reloaded
        );
        assert_eq!(project.lists().0[0].name, "Scene");
        assert_eq!(project.file["targets"]["words"], 5);
        assert_eq!(
            project.project_outside_reload().unwrap(),
            ProjectFileChange::None
        );
    }

    #[test]
    fn data_equal_to_the_memory_is_no_change() {
        let (_dir, mut project) = open_project();
        write(&project, r#"{"statuses":[],"labels":[],"format":1}"#);
        assert_eq!(
            project.project_outside_reload().unwrap(),
            ProjectFileChange::None
        );
    }

    #[test]
    fn bad_files_are_rejected_once_and_leave_the_memory_alone() {
        let (_dir, mut project) = open_project();
        let before = project.lists();
        for (text, error) in [
            (r#"{ "format": 2, "labels": [] }"#, CoreError::FormatTooNew),
            (r#"{ "format": 0 }"#, CoreError::Damaged),
            (r#"{ "labels": [] }"#, CoreError::Damaged),
            (r#"[1, 2]"#, CoreError::Damaged),
            (r#"{ "format": 1, "statuses": 4 }"#, CoreError::Damaged),
            ("", CoreError::Damaged),
        ] {
            write(&project, text);
            assert_eq!(
                project.project_outside_reload().unwrap(),
                ProjectFileChange::Rejected(error),
                "{text}"
            );
            assert_eq!(
                project.project_outside_reload().unwrap(),
                ProjectFileChange::None,
                "{text} is reported once"
            );
            assert_eq!(project.lists(), before);
        }
    }

    #[test]
    fn a_missing_file_leaves_the_memory_alone() {
        let (_dir, mut project) = open_project();
        fs::remove_file(project.lazuli_dir().join(PROJECT_FILE)).unwrap();
        assert_eq!(
            project.project_outside_reload().unwrap(),
            ProjectFileChange::None
        );
    }
}
