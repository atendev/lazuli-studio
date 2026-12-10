use lazuli_core::project::{Migration, OpenOutcome, Registry, CURRENT_FORMAT};
use lazuli_core::CoreError;
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

fn snapshot(root: &Path) -> BTreeMap<String, Option<Vec<u8>>> {
    fn walk(base: &Path, dir: &Path, out: &mut BTreeMap<String, Option<Vec<u8>>>) {
        for entry in fs::read_dir(dir).unwrap() {
            let entry = entry.unwrap();
            let path = entry.path();
            let rel = path
                .strip_prefix(base)
                .unwrap()
                .to_string_lossy()
                .into_owned();
            if entry.file_type().unwrap().is_dir() {
                out.insert(format!("{rel}/"), None);
                walk(base, &path, out);
            } else {
                out.insert(rel, Some(fs::read(&path).unwrap()));
            }
        }
    }
    let mut out = BTreeMap::new();
    walk(root, root, &mut out);
    out
}

fn text(files: &BTreeMap<String, Option<Vec<u8>>>, key: &str) -> String {
    String::from_utf8(files[key].clone().unwrap()).unwrap()
}

fn opened(outcome: OpenOutcome) -> lazuli_core::project::Project {
    match outcome {
        OpenOutcome::Opened(project) => *project,
        OpenOutcome::AlreadyOpen { path } => panic!("already open: {}", path.display()),
    }
}

#[test]
fn create_makes_exactly_the_blank_template() {
    let parent = tempfile::tempdir().unwrap();
    let registry = Registry::default();
    let project = registry.create(parent.path(), "My Novel").unwrap();
    assert_eq!(project.name(), "My Novel");

    let files = snapshot(&parent.path().join("My Novel"));
    let keys: Vec<&str> = files.keys().map(String::as_str).collect();
    assert_eq!(
        keys,
        [
            ".lazuli/",
            ".lazuli/.gitignore",
            ".lazuli/binder.json",
            ".lazuli/index.json",
            ".lazuli/project.json",
            "Manuscript/",
            "Research/",
            "Trash/",
        ]
    );
    assert_eq!(text(&files, ".lazuli/.gitignore"), "index.json\n");
    assert_eq!(text(&files, ".lazuli/index.json"), "{}\n");
    assert_eq!(
        text(&files, ".lazuli/project.json"),
        "{\n  \"format\": 1,\n  \"labels\": [],\n  \"statuses\": []\n}\n"
    );
    assert_eq!(
        text(&files, ".lazuli/binder.json"),
        "{\n  \"manuscript\": [],\n  \"research\": [],\n  \"trash\": [],\n  \"missing\": []\n}\n"
    );
}

#[test]
fn create_refuses_blocked_and_taken_names_and_missing_parents() {
    let parent = tempfile::tempdir().unwrap();
    let registry = Registry::default();
    assert!(matches!(
        registry.create(parent.path(), "a/b"),
        Err(CoreError::NameBlocked)
    ));
    assert!(matches!(
        registry.create(parent.path(), ""),
        Err(CoreError::NameBlocked)
    ));
    fs::create_dir(parent.path().join("Novel")).unwrap();
    assert!(matches!(
        registry.create(parent.path(), "Novel"),
        Err(CoreError::NameTaken)
    ));
    assert!(matches!(
        registry.create(parent.path(), "novel"),
        Err(CoreError::NameTaken)
    ));
    assert!(matches!(
        registry.create(&parent.path().join("nope"), "Novel"),
        Err(CoreError::NotFound)
    ));
    assert_eq!(fs::read_dir(parent.path()).unwrap().count(), 1);
}

#[test]
fn a_created_project_is_open_and_closing_frees_it() {
    let parent = tempfile::tempdir().unwrap();
    let registry = Registry::default();
    let project = registry.create(parent.path(), "My Novel").unwrap();
    let path = parent.path().join("My Novel");
    assert!(matches!(
        registry.open(&path).unwrap(),
        OpenOutcome::AlreadyOpen { .. }
    ));
    project.close();
    let again = opened(registry.open(&path).unwrap());
    assert_eq!(again.view(None).name, "My Novel");
}

#[test]
fn opening_twice_returns_already_open_with_the_canonical_path() {
    let parent = tempfile::tempdir().unwrap();
    Registry::default()
        .create(parent.path(), "My Novel")
        .unwrap()
        .close();
    let path = parent.path().join("My Novel");
    let registry = Registry::default();
    let first = opened(registry.open(&path).unwrap());
    match registry.open(&path).unwrap() {
        OpenOutcome::AlreadyOpen { path: reported } => {
            assert_eq!(reported, fs::canonicalize(&path).unwrap());
        }
        OpenOutcome::Opened(_) => panic!("second open must not succeed"),
    }
    assert_eq!(registry.open_paths(), [fs::canonicalize(&path).unwrap()]);
    drop(first);
    assert!(registry.open_paths().is_empty());
}

#[cfg(unix)]
#[test]
fn a_symlink_to_an_open_project_is_already_open() {
    let parent = tempfile::tempdir().unwrap();
    let registry = Registry::default();
    let _project = registry.create(parent.path(), "My Novel").unwrap();
    let link = parent.path().join("link");
    std::os::unix::fs::symlink(parent.path().join("My Novel"), &link).unwrap();
    assert!(matches!(
        registry.open(&link).unwrap(),
        OpenOutcome::AlreadyOpen { .. }
    ));
    assert!(matches!(
        registry
            .open(&parent.path().join("My Novel/../My Novel"))
            .unwrap(),
        OpenOutcome::AlreadyOpen { .. }
    ));
}

#[test]
fn a_failed_open_does_not_hold_the_registry_slot() {
    let parent = tempfile::tempdir().unwrap();
    let registry = Registry::default();
    registry.create(parent.path(), "My Novel").unwrap().close();
    let path = parent.path().join("My Novel");
    fs::write(path.join(".lazuli/project.json"), "{ nope").unwrap();
    assert!(matches!(registry.open(&path), Err(CoreError::Damaged)));
    assert!(registry.open_paths().is_empty());
}

#[test]
fn open_refuses_what_is_not_a_project() {
    let dir = tempfile::tempdir().unwrap();
    let registry = Registry::default();
    assert!(matches!(
        registry.open(dir.path()),
        Err(CoreError::NotAProject)
    ));
    fs::create_dir(dir.path().join(".lazuli")).unwrap();
    assert!(matches!(
        registry.open(dir.path()),
        Err(CoreError::NotAProject)
    ));
    let file = dir.path().join("file.md");
    fs::write(&file, "x").unwrap();
    assert!(matches!(registry.open(&file), Err(CoreError::NotAProject)));
    assert!(matches!(
        registry.open(&dir.path().join("missing")),
        Err(CoreError::NotFound)
    ));
}

fn made_project() -> (tempfile::TempDir, std::path::PathBuf) {
    let parent = tempfile::tempdir().unwrap();
    Registry::default()
        .create(parent.path(), "My Novel")
        .unwrap()
        .close();
    let path = parent.path().join("My Novel");
    (parent, path)
}

#[test]
fn open_refuses_damaged_project_and_binder_files() {
    for (file, content) in [
        ("project.json", "{ nope"),
        ("project.json", "[]"),
        ("project.json", "{\"labels\": []}"),
        ("project.json", "{\"format\": \"1\"}"),
        ("project.json", "{\"format\": 0}"),
        (
            "project.json",
            "{\"format\": 1, \"labels\": [{\"color\": null}]}",
        ),
        ("project.json", "{\"format\": 1, \"statuses\": 3}"),
        ("binder.json", "{ nope"),
        ("binder.json", "[]"),
    ] {
        let (_parent, path) = made_project();
        fs::write(path.join(".lazuli").join(file), content).unwrap();
        let before = snapshot(&path);
        assert!(
            matches!(Registry::default().open(&path), Err(CoreError::Damaged)),
            "{file}: {content}"
        );
        assert_eq!(snapshot(&path), before, "nothing written for {file}");
    }
}

#[test]
fn open_refuses_a_missing_binder() {
    let (_parent, path) = made_project();
    fs::remove_file(path.join(".lazuli/binder.json")).unwrap();
    assert!(matches!(
        Registry::default().open(&path),
        Err(CoreError::Damaged)
    ));
}

#[test]
fn open_refuses_a_newer_format_and_writes_nothing() {
    let (_parent, path) = made_project();
    fs::write(
        path.join(".lazuli/project.json"),
        "{\n  \"format\": 2,\n  \"somethingNew\": {}\n}\n",
    )
    .unwrap();
    fs::write(path.join(".lazuli/.lazuli-write-abc123.tmp"), "x").unwrap();
    let before = snapshot(&path);
    assert!(matches!(
        Registry::default().open(&path),
        Err(CoreError::FormatTooNew)
    ));
    assert_eq!(snapshot(&path), before);
}

#[test]
fn open_reads_labels_statuses_and_the_binder() {
    let (_parent, path) = made_project();
    fs::write(
        path.join(".lazuli/project.json"),
        r#"{"format":1,"labels":[{"name":"Mara","color":"blue"},{"name":"Theo","color":null}],"statuses":[{"name":"To do"}]}"#,
    )
    .unwrap();
    let project = opened(Registry::default().open(&path).unwrap());
    let view = project.view(None);
    assert_eq!(view.format, CURRENT_FORMAT);
    assert_eq!(view.labels.len(), 2);
    assert_eq!(view.labels[0].name, "Mara");
    assert_eq!(view.labels[0].color.as_deref(), Some("blue"));
    assert_eq!(view.labels[1].color, None);
    assert_eq!(view.statuses[0].name, "To do");
    assert_eq!(view.tree["manuscript"], serde_json::json!([]));
    assert_eq!(
        view.path,
        fs::canonicalize(&path).unwrap().to_string_lossy()
    );
    assert!(view.restore.is_none());
}

#[test]
fn open_removes_leftover_temp_files_but_nothing_else() {
    let (_parent, path) = made_project();
    fs::write(path.join("Manuscript/.lazuli-write-abc123.tmp"), "x").unwrap();
    fs::write(path.join("Manuscript/Chapter.md"), "text").unwrap();
    fs::write(path.join("README.md"), "root file").unwrap();
    let _project = opened(Registry::default().open(&path).unwrap());
    assert!(!path.join("Manuscript/.lazuli-write-abc123.tmp").exists());
    assert!(path.join("Manuscript/Chapter.md").exists());
    assert!(path.join("README.md").exists());
}

fn old_fixture() -> (tempfile::TempDir, std::path::PathBuf) {
    let (parent, path) = made_project();
    fs::write(
        path.join(".lazuli/project.json"),
        "{\n  \"format\": 1,\n  \"labels\": [],\n  \"statuses\": [],\n  \"keepMe\": true\n}\n",
    )
    .unwrap();
    fs::create_dir_all(path.join(".lazuli/snapshots/abc")).unwrap();
    fs::write(path.join(".lazuli/snapshots/abc/snapshots.json"), "[]").unwrap();
    fs::create_dir_all(path.join(".lazuli/backup-v0")).unwrap();
    fs::write(path.join(".lazuli/backup-v0/old.txt"), "older backup").unwrap();
    fs::create_dir_all(path.join(".lazuli/notes")).unwrap();
    fs::write(path.join(".lazuli/notes/N1.md"), "a note").unwrap();
    (parent, path)
}

fn rename_migration() -> Migration {
    Migration::new(1, |lazuli| {
        fs::rename(lazuli.join("notes"), lazuli.join("notes-v2"))?;
        Ok(())
    })
}

#[test]
fn an_older_format_is_backed_up_then_upgraded() {
    let (_parent, path) = old_fixture();
    let before = snapshot(&path);
    let migrations = [rename_migration()];
    let project = opened(
        Registry::default()
            .open_with(&path, 2, &migrations)
            .unwrap(),
    );
    assert_eq!(project.view(None).format, 2);

    let after = snapshot(&path);
    assert_eq!(
        text(&after, ".lazuli/project.json"),
        "{\n  \"format\": 2,\n  \"labels\": [],\n  \"statuses\": [],\n  \"keepMe\": true\n}\n"
    );
    assert!(after.contains_key(".lazuli/notes-v2/N1.md"));
    assert!(!after.contains_key(".lazuli/notes/N1.md"));

    for (key, value) in &before {
        if key.starts_with(".lazuli/") && !key.starts_with(".lazuli/backup-v0") {
            if key.starts_with(".lazuli/snapshots") {
                assert_eq!(after.get(key), Some(value), "snapshots stay: {key}");
                assert!(
                    !after.contains_key(&format!(".lazuli/backup-v1/{}", &key[8..])),
                    "backup leaves out snapshots: {key}"
                );
            } else {
                assert_eq!(
                    after.get(&format!(".lazuli/backup-v1/{}", &key[8..])),
                    Some(value),
                    "backed up: {key}"
                );
            }
        }
    }
    assert!(
        !after
            .keys()
            .any(|k| k.starts_with(".lazuli/backup-v1/backup-v0")),
        "backup leaves out earlier backups"
    );
    assert!(after.contains_key(".lazuli/backup-v0/old.txt"));
}

#[test]
fn a_failed_upgrade_rolls_back_from_the_backup() {
    let (_parent, path) = old_fixture();
    let before = snapshot(&path);
    let migrations = [Migration::new(1, |lazuli| {
        fs::write(lazuli.join("half-done.json"), "{}")?;
        fs::remove_file(lazuli.join("index.json"))?;
        Err(CoreError::Io {
            message: "forced".into(),
        })
    })];
    let registry = Registry::default();
    let result = registry.open_with(&path, 2, &migrations);
    assert!(matches!(result, Err(CoreError::Io { .. })));
    assert_eq!(snapshot(&path), before);
    assert!(registry.open_paths().is_empty());
}

#[test]
fn a_gap_in_the_upgrade_chain_is_refused_before_anything_is_written() {
    let (_parent, path) = old_fixture();
    let before = snapshot(&path);
    let result = Registry::default().open_with(&path, 3, &[rename_migration()]);
    assert!(matches!(result, Err(CoreError::Damaged)));
    assert_eq!(snapshot(&path), before);
}

#[test]
fn unknown_project_json_keys_stay_where_they_were_through_an_upgrade() {
    let (_parent, path) = old_fixture();
    fs::write(
        path.join(".lazuli/project.json"),
        "{\n  \"zFirst\": 1,\n  \"format\": 1,\n  \"labels\": [],\n  \"mid\": [1, 2],\n  \"statuses\": []\n}\n",
    )
    .unwrap();
    let migrations = [Migration::new(1, |_| Ok(()))];
    opened(
        Registry::default()
            .open_with(&path, 2, &migrations)
            .unwrap(),
    );
    assert_eq!(
        fs::read_to_string(path.join(".lazuli/project.json")).unwrap(),
        "{\n  \"zFirst\": 1,\n  \"format\": 2,\n  \"labels\": [],\n  \"mid\": [\n    1,\n    2\n  ],\n  \"statuses\": []\n}\n"
    );
}
