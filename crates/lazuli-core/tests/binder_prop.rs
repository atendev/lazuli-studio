//! Any sequence of binder actions keeps `binder.json` and the disk in agreement.
//!
//! Reconcile arrives in a later ticket; until then "agreement" is checked directly: the Items on disk
//! under the three section folders are exactly the Items in the tree, and `binder.json` equals the
//! tree in memory. That is the property reconcile needs to report no change.

use lazuli_core::binder::{Binder, DirTrash, ItemKind, Node, Parent, Section};
use lazuli_core::project::Registry;
use proptest::prelude::*;
use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone)]
enum Op {
    Create {
        parent: usize,
        folder: bool,
        name: usize,
        index: usize,
    },
    Rename {
        item: usize,
        name: usize,
    },
    Move {
        item: usize,
        parent: usize,
        index: usize,
    },
    Trash {
        item: usize,
    },
    PutBack {
        item: usize,
    },
    Empty,
}

const NAMES: [&str; 9] = [
    "a", "A", "b", "Untitled", "Part", "part", "x?", "CON", "a.md",
];

fn op() -> impl Strategy<Value = Op> {
    prop_oneof![
        (0..40usize, any::<bool>(), 0..NAMES.len() + 1, 0..6usize).prop_map(
            |(parent, folder, name, index)| Op::Create {
                parent,
                folder,
                name,
                index
            }
        ),
        (0..40usize, 0..NAMES.len()).prop_map(|(item, name)| Op::Rename { item, name }),
        (0..40usize, 0..40usize, 0..6usize).prop_map(|(item, parent, index)| Op::Move {
            item,
            parent,
            index
        }),
        (0..40usize).prop_map(|item| Op::Trash { item }),
        (0..40usize).prop_map(|item| Op::PutBack { item }),
        Just(Op::Empty),
    ]
}

fn flatten(list: &[Node], out: &mut Vec<Node>) {
    for n in list {
        out.push(n.clone());
        if let Some(c) = &n.children {
            flatten(c, out);
        }
    }
}

fn all(tree: &Binder) -> Vec<Node> {
    let mut out = Vec::new();
    for list in [&tree.manuscript, &tree.research, &tree.trash] {
        flatten(list, &mut out);
    }
    out
}

fn expected_paths(prefix: &str, list: &[Node], out: &mut BTreeSet<String>) {
    for n in list {
        let path = format!("{prefix}/{}", n.name);
        out.insert(path.clone());
        if let Some(c) = &n.children {
            expected_paths(&path, c, out);
        }
    }
}

fn disk_paths(base: &Path, dir: &Path, out: &mut BTreeSet<String>) {
    for entry in fs::read_dir(dir).unwrap().flatten() {
        let rel = entry
            .path()
            .strip_prefix(base)
            .unwrap()
            .to_string_lossy()
            .replace('\\', "/");
        out.insert(rel);
        if entry.file_type().unwrap().is_dir() {
            disk_paths(base, &entry.path(), out);
        }
    }
}

fn assert_agreement(root: &Path, tree: &Binder) {
    let mut want = BTreeSet::new();
    expected_paths("Manuscript", &tree.manuscript, &mut want);
    expected_paths("Research", &tree.research, &mut want);
    expected_paths("Trash", &tree.trash, &mut want);
    let mut have = BTreeSet::new();
    for section in ["Manuscript", "Research", "Trash"] {
        disk_paths(root, &root.join(section), &mut have);
    }
    assert_eq!(have, want, "disk and tree disagree");
    let on_disk: Binder =
        serde_json::from_slice(&fs::read(root.join(".lazuli/binder.json")).unwrap()).unwrap();
    assert_eq!(&on_disk, tree, "binder.json and memory disagree");
    let ids: Vec<String> = all(tree).into_iter().map(|n| n.id).collect();
    let unique: BTreeSet<&String> = ids.iter().collect();
    assert_eq!(ids.len(), unique.len(), "ids repeat");
    for section in [&tree.manuscript, &tree.research] {
        assert!(section.iter().all(|n| n.origin.is_none()));
    }
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(48))]

    #[test]
    fn disk_and_binder_json_always_agree(ops in proptest::collection::vec(op(), 1..30)) {
        let dir = tempfile::tempdir().unwrap();
        let bin = dir.path().join("bin");
        fs::create_dir(&bin).unwrap();
        let trasher = DirTrash::new(&bin);
        let mut p = Registry::default().create(dir.path(), "Novel").unwrap();
        for op in ops {
            let nodes = all(&p.binder_get());
            let pick = |i: usize| nodes.get(i % nodes.len().max(1));
            let parent_of = |i: usize| -> Parent {
                match (i % (nodes.len() + 2), nodes.get(i % (nodes.len() + 2))) {
                    (_, Some(n)) if !i.is_multiple_of(3) => Parent::Item(n.id.clone()),
                    (k, _) if k % 2 == 0 => Parent::Section(Section::Manuscript),
                    _ => Parent::Section(Section::Research),
                }
            };
            let _ = match op {
                Op::Create { parent, folder, name, index } => {
                    let kind = if folder { ItemKind::Folder } else { ItemKind::Document };
                    let name = NAMES.get(name).copied();
                    p.item_create(&parent_of(parent), Some(index), kind, name).map(|_| ())
                }
                Op::Rename { item, name } => match pick(item) {
                    Some(n) => p.item_rename(&n.id, NAMES[name]),
                    None => Ok(()),
                },
                Op::Move { item, parent, index } => match pick(item) {
                    Some(n) => p.item_move(&n.id, &parent_of(parent), Some(index)),
                    None => Ok(()),
                },
                Op::Trash { item } => match pick(item) {
                    Some(n) => p.item_trash(&n.id),
                    None => Ok(()),
                },
                Op::PutBack { item } => match pick(item) {
                    Some(n) => p.item_put_back(&n.id),
                    None => Ok(()),
                },
                Op::Empty => p.trash_empty(&trasher).map(|_| ()),
            };
            assert_agreement(p.root(), &p.binder_get());
        }
    }
}
