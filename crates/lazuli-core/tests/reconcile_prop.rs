//! Reconcile is idempotent after any outside change, and it touches nothing under `.lazuli/` except
//! `binder.json` and `index.json`.

use lazuli_core::binder::{ItemKind, Parent, Section};
use lazuli_core::project::{OpenOutcome, Project, Registry};
use proptest::prelude::*;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone)]
enum Op {
    Create {
        dir: usize,
        folder: bool,
        name: usize,
        text: usize,
    },
    Delete {
        entry: usize,
    },
    Rename {
        entry: usize,
        name: usize,
    },
    Move {
        entry: usize,
        dir: usize,
    },
    Edit {
        entry: usize,
        text: usize,
    },
}

const NAMES: [&str; 6] = ["a", "b", "c", "Part", "part", "Zed"];
const TEXTS: [&str; 3] = ["", "one\n", "two\n"];

fn op() -> impl Strategy<Value = Op> {
    prop_oneof![
        (0..40usize, any::<bool>(), 0..NAMES.len(), 0..TEXTS.len()).prop_map(
            |(dir, folder, name, text)| Op::Create {
                dir,
                folder,
                name,
                text
            }
        ),
        (0..40usize).prop_map(|entry| Op::Delete { entry }),
        (0..40usize, 0..NAMES.len()).prop_map(|(entry, name)| Op::Rename { entry, name }),
        (0..40usize, 0..40usize).prop_map(|(entry, dir)| Op::Move { entry, dir }),
        (0..40usize, 0..TEXTS.len()).prop_map(|(entry, text)| Op::Edit { entry, text }),
    ]
}

fn walk(base: &Path, dir: &Path, out: &mut Vec<PathBuf>) {
    let mut entries: Vec<_> = fs::read_dir(dir).unwrap().flatten().collect();
    entries.sort_by_key(|e| e.file_name());
    for entry in entries {
        let path = entry.path();
        out.push(path.strip_prefix(base).unwrap().to_path_buf());
        if entry.file_type().unwrap().is_dir() {
            walk(base, &path, out);
        }
    }
}

/// Everything under the three section folders, as paths relative to the Project.
fn entries(root: &Path) -> Vec<PathBuf> {
    let mut out = Vec::new();
    for section in Section::ALL {
        walk(root, &root.join(section.dir_name()), &mut out);
    }
    out
}

fn dirs(root: &Path) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = Section::ALL
        .iter()
        .map(|s| PathBuf::from(s.dir_name()))
        .collect();
    out.extend(entries(root).into_iter().filter(|p| root.join(p).is_dir()));
    out
}

fn pick<T>(list: &[T], at: usize) -> Option<&T> {
    if list.is_empty() {
        None
    } else {
        Some(&list[at % list.len()])
    }
}

fn apply(root: &Path, op: &Op) {
    let all = entries(root);
    let dirs = dirs(root);
    match op {
        Op::Create {
            dir,
            folder,
            name,
            text,
        } => {
            let parent = pick(&dirs, *dir).unwrap();
            let base = root.join(parent).join(NAMES[*name]);
            if *folder {
                let _ = fs::create_dir(base);
            } else {
                let file = base.with_extension("md");
                if !file.exists() {
                    let _ = fs::write(file, TEXTS[*text]);
                }
            }
        }
        Op::Delete { entry } => {
            if let Some(p) = pick(&all, *entry) {
                let full = root.join(p);
                if full.is_dir() {
                    let _ = fs::remove_dir_all(full);
                } else {
                    let _ = fs::remove_file(full);
                }
            }
        }
        Op::Rename { entry, name } => {
            if let Some(p) = pick(&all, *entry) {
                let full = root.join(p);
                let mut to = full.with_file_name(NAMES[*name]);
                if full.is_file() {
                    to.set_extension("md");
                }
                if !to.exists() {
                    let _ = fs::rename(full, to);
                }
            }
        }
        Op::Move { entry, dir } => {
            if let (Some(p), Some(d)) = (pick(&all, *entry), pick(&dirs, *dir)) {
                let full = root.join(p);
                let to = root.join(d).join(p.file_name().unwrap());
                if !to.exists() && !root.join(d).starts_with(&full) {
                    let _ = fs::rename(full, to);
                }
            }
        }
        Op::Edit { entry, text } => {
            if let Some(p) = pick(&all, *entry) {
                let full = root.join(p);
                if full.is_file() {
                    let _ = fs::write(full, TEXTS[*text]);
                }
            }
        }
    }
}

fn open(registry: &Registry, root: &Path) -> Project {
    match registry.open(root).unwrap() {
        OpenOutcome::Opened(project) => *project,
        OpenOutcome::AlreadyOpen { .. } => panic!("already open"),
    }
}

/// Every file under `.lazuli/` except the two reconcile may write, with its bytes.
fn guarded(root: &Path) -> Vec<(PathBuf, Vec<u8>)> {
    let lazuli = root.join(".lazuli");
    let mut found = Vec::new();
    walk(&lazuli, &lazuli, &mut found);
    found
        .into_iter()
        .filter(|p| p != Path::new("binder.json") && p != Path::new("index.json"))
        .filter(|p| lazuli.join(p).is_file())
        .map(|p| {
            let bytes = fs::read(lazuli.join(&p)).unwrap();
            (p, bytes)
        })
        .collect()
}

fn seed(registry: &Registry, dir: &Path) -> PathBuf {
    let mut project = registry.create(dir, "Novel").unwrap();
    let root = project.root().to_path_buf();
    let part = project
        .item_create(
            &Parent::Section(Section::Manuscript),
            None,
            ItemKind::Folder,
            Some("Part"),
        )
        .unwrap();
    for (i, parent) in [
        Parent::Section(Section::Manuscript),
        Parent::Section(Section::Research),
        Parent::Item(part.id.clone()),
    ]
    .iter()
    .enumerate()
    {
        let doc = project
            .item_create(parent, None, ItemKind::Document, Some(&format!("Doc {i}")))
            .unwrap();
        let path = root.join(project.item_path(&doc.id).unwrap());
        fs::write(path, format!("text {i}\n")).unwrap();
    }
    project.reconcile().unwrap();
    project.close();
    fs::create_dir_all(root.join(".lazuli/notes")).unwrap();
    fs::write(
        root.join(".lazuli/notes/PLANTED0000000000000000000.md"),
        "note\n",
    )
    .unwrap();
    fs::create_dir_all(root.join(".lazuli/snapshots")).unwrap();
    fs::write(root.join(".lazuli/snapshots/planted.md"), "snapshot\n").unwrap();
    root
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(64))]

    #[test]
    fn a_second_run_reports_nothing_and_lazuli_is_left_alone(
        ops in proptest::collection::vec(op(), 1..14)
    ) {
        let dir = tempfile::tempdir().unwrap();
        let registry = Registry::default();
        let root = seed(&registry, dir.path());
        let guard_before = guarded(&root);
        prop_assert!(guard_before.len() >= 2, "planted files missing");

        for op in &ops {
            apply(&root, op);
        }

        let first = open(&registry, &root);
        first.close();
        let binder = fs::read(root.join(".lazuli/binder.json")).unwrap();
        let index = fs::read(root.join(".lazuli/index.json")).unwrap();

        let second = open(&registry, &root);
        prop_assert!(
            second.open_report().is_empty(),
            "second run reported {:?}",
            second.open_report()
        );
        second.close();
        prop_assert_eq!(&fs::read(root.join(".lazuli/binder.json")).unwrap(), &binder);
        prop_assert_eq!(&fs::read(root.join(".lazuli/index.json")).unwrap(), &index);
        prop_assert_eq!(guarded(&root), guard_before);
    }
}
