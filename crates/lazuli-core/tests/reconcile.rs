use lazuli_core::binder::{Binder, ItemKind, Node, Parent, Section};
use lazuli_core::project::{OpenOutcome, Project, Registry};
use lazuli_core::reconcile::{ReconcileReport, RenameHint};
use std::fs;
use std::path::{Path, PathBuf};

struct Env {
    _dir: tempfile::TempDir,
    root: PathBuf,
    registry: Registry,
}

fn env() -> Env {
    let dir = tempfile::tempdir().unwrap();
    let registry = Registry::default();
    let project = registry.create(dir.path(), "Novel").unwrap();
    let root = project.root().to_path_buf();
    project.close();
    Env {
        _dir: dir,
        root,
        registry,
    }
}

impl Env {
    fn open(&self) -> Project {
        match self.registry.open(&self.root).unwrap() {
            OpenOutcome::Opened(project) => *project,
            OpenOutcome::AlreadyOpen { .. } => panic!("already open"),
        }
    }

    fn write(&self, rel: &str, text: &str) {
        let path = self.root.join(rel);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, text).unwrap();
    }

    fn binder_bytes(&self) -> Vec<u8> {
        fs::read(self.root.join(".lazuli/binder.json")).unwrap()
    }

    fn index_text(&self) -> String {
        fs::read_to_string(self.root.join(".lazuli/index.json")).unwrap()
    }
}

fn add_doc(project: &mut Project, parent: &Parent, title: &str, text: &str) -> Node {
    let node = project
        .item_create(parent, None, ItemKind::Document, Some(title))
        .unwrap();
    let path = project.root().join(project.item_path(&node.id).unwrap());
    fs::write(path, text).unwrap();
    project.reconcile().unwrap();
    node
}

fn add_folder(project: &mut Project, parent: &Parent, name: &str) -> Node {
    project
        .item_create(parent, None, ItemKind::Folder, Some(name))
        .unwrap()
}

fn manuscript() -> Parent {
    Parent::Section(Section::Manuscript)
}

fn names(list: &[Node]) -> Vec<&str> {
    list.iter().map(|n| n.name.as_str()).collect()
}

fn paths(changes: &[lazuli_core::reconcile::Change]) -> Vec<&str> {
    changes.iter().map(|c| c.path.as_str()).collect()
}

fn binder_of(env: &Env) -> Binder {
    serde_json::from_slice(&env.binder_bytes()).unwrap()
}

// Step 1: same path.
#[test]
fn same_path_keeps_the_id_and_changes_nothing() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "One", "first\n");
    project.close();
    let before = env.binder_bytes();
    let index_before = env.index_text();

    let project = env.open();
    assert!(project.open_report().is_empty());
    assert_eq!(project.binder_get().manuscript[0].id, doc.id);
    project.close();
    assert_eq!(env.binder_bytes(), before);
    assert_eq!(env.index_text(), index_before);
}

// Step 2: a rename the watcher saw.
#[test]
fn a_live_rename_hint_carries_the_id_even_when_the_text_changed() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "One", "first\n");
    let other = add_doc(&mut project, &manuscript(), "Two", "second\n");
    fs::rename(
        env.root.join("Manuscript/One.md"),
        env.root.join("Manuscript/Uno.md"),
    )
    .unwrap();
    fs::write(env.root.join("Manuscript/Uno.md"), "first, edited\n").unwrap();

    let report = project
        .reconcile_with(&[RenameHint {
            from: "Manuscript/One.md".into(),
            to: "Manuscript/Uno.md".into(),
        }])
        .unwrap();
    assert_eq!(report.renamed.len(), 1);
    assert_eq!(report.renamed[0].id, doc.id);
    assert_eq!(report.renamed[0].to, "Manuscript/Uno.md");
    assert!(report.added.is_empty() && report.missing.is_empty());
    let tree = project.binder_get();
    assert_eq!(names(&tree.manuscript), ["Uno.md", "Two.md"]);
    assert_eq!(tree.manuscript[1].id, other.id);
}

#[test]
fn a_live_folder_rename_hint_carries_the_children() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Part 1");
    let doc = add_doc(&mut project, &Parent::Item(folder.id.clone()), "A", "a\n");
    fs::rename(
        env.root.join("Manuscript/Part 1"),
        env.root.join("Manuscript/Act 1"),
    )
    .unwrap();

    let report = project
        .reconcile_with(&[RenameHint {
            from: "Manuscript/Part 1".into(),
            to: "Manuscript/Act 1".into(),
        }])
        .unwrap();
    assert_eq!(report.renamed.len(), 2);
    let tree = project.binder_get();
    assert_eq!(tree.manuscript[0].id, folder.id);
    assert_eq!(tree.manuscript[0].name, "Act 1");
    assert_eq!(tree.manuscript[0].children.as_ref().unwrap()[0].id, doc.id);
}

// Step 3: a returning file.
#[test]
fn a_returning_file_takes_its_id_and_place_back_whatever_its_content() {
    let env = env();
    let mut project = env.open();
    let a = add_doc(&mut project, &manuscript(), "A", "a\n");
    let b = add_doc(&mut project, &manuscript(), "B", "b\n");
    let c = add_doc(&mut project, &manuscript(), "C", "c\n");
    project.close();
    fs::remove_file(env.root.join("Manuscript/B.md")).unwrap();

    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(paths(&report.missing), ["Manuscript/B.md"]);
    let binder = project.binder_get();
    assert_eq!(names(&binder.manuscript), ["A.md", "C.md"]);
    assert_eq!(binder.missing.len(), 1);
    assert_eq!(binder.missing[0].id, b.id);
    assert_eq!(binder.missing[0].path, "Manuscript/B.md");
    assert_eq!(binder.missing[0].parent, "manuscript");
    assert_eq!(binder.missing[0].index, 1);
    project.close();

    env.write("Manuscript/B.md", "something else entirely\n");
    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(paths(&report.returned), ["Manuscript/B.md"]);
    let binder = project.binder_get();
    assert!(binder.missing.is_empty());
    assert_eq!(
        binder
            .manuscript
            .iter()
            .map(|n| n.id.as_str())
            .collect::<Vec<_>>(),
        [a.id.as_str(), b.id.as_str(), c.id.as_str()]
    );
}

#[test]
fn a_returning_folder_brings_its_children_back_in_order() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Part 1");
    let inside = Parent::Item(folder.id.clone());
    let one = add_doc(&mut project, &inside, "One", "1\n");
    let two = add_doc(&mut project, &inside, "Two", "2\n");
    project.close();
    let hidden = env.root.join("hidden");
    fs::rename(env.root.join("Manuscript/Part 1"), &hidden).unwrap();

    let project = env.open();
    assert_eq!(project.binder_get().missing.len(), 3);
    assert!(project.binder_get().manuscript.is_empty());
    project.close();

    fs::rename(&hidden, env.root.join("Manuscript/Part 1")).unwrap();
    let project = env.open();
    let binder = project.binder_get();
    assert!(binder.missing.is_empty());
    assert_eq!(binder.manuscript[0].id, folder.id);
    let kids = binder.manuscript[0].children.as_ref().unwrap();
    assert_eq!(kids[0].id, one.id);
    assert_eq!(kids[1].id, two.id);
}

// Step 4: a rename while closed, found by hash.
#[test]
fn a_rename_while_closed_is_found_by_hash_and_keeps_its_place() {
    let env = env();
    let mut project = env.open();
    let a = add_doc(&mut project, &manuscript(), "A", "alpha\n");
    let b = add_doc(&mut project, &manuscript(), "B", "bravo\n");
    let c = add_doc(&mut project, &manuscript(), "C", "charlie\n");
    project.close();
    fs::rename(
        env.root.join("Manuscript/B.md"),
        env.root.join("Manuscript/Bee.md"),
    )
    .unwrap();

    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(report.renamed.len(), 1);
    assert_eq!(report.renamed[0].from, "Manuscript/B.md");
    assert_eq!(report.renamed[0].to, "Manuscript/Bee.md");
    assert!(report.added.is_empty() && report.missing.is_empty());
    let tree = project.binder_get();
    assert_eq!(names(&tree.manuscript), ["A.md", "Bee.md", "C.md"]);
    assert_eq!(tree.manuscript[0].id, a.id);
    assert_eq!(tree.manuscript[1].id, b.id);
    assert_eq!(tree.manuscript[2].id, c.id);
}

#[test]
fn a_move_to_another_folder_while_closed_goes_to_the_end_there() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Part 1");
    let inside = Parent::Item(folder.id.clone());
    add_doc(&mut project, &inside, "Old", "old\n");
    let moved = add_doc(&mut project, &manuscript(), "Moving", "moving\n");
    project.close();
    fs::rename(
        env.root.join("Manuscript/Moving.md"),
        env.root.join("Manuscript/Part 1/Moving.md"),
    )
    .unwrap();

    let project = env.open();
    let tree = project.binder_get();
    let kids = tree.manuscript[0].children.as_ref().unwrap();
    assert_eq!(names(kids), ["Old.md", "Moving.md"]);
    assert_eq!(kids[1].id, moved.id);
    assert_eq!(tree.manuscript.len(), 1);
}

#[test]
fn a_move_to_another_section_while_closed_keeps_the_id() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "Idea", "an idea\n");
    project.close();
    fs::rename(
        env.root.join("Manuscript/Idea.md"),
        env.root.join("Research/Idea.md"),
    )
    .unwrap();

    let project = env.open();
    let tree = project.binder_get();
    assert!(tree.manuscript.is_empty());
    assert_eq!(tree.research[0].id, doc.id);
}

#[test]
fn a_hash_shared_by_two_new_files_matches_neither() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "A", "same text\n");
    project.close();
    fs::remove_file(env.root.join("Manuscript/A.md")).unwrap();
    env.write("Manuscript/X.md", "same text\n");
    env.write("Manuscript/Y.md", "same text\n");

    let project = env.open();
    let tree = project.binder_get();
    assert_eq!(names(&tree.manuscript), ["X.md", "Y.md"]);
    assert!(tree.manuscript.iter().all(|n| n.id != doc.id));
    assert_eq!(tree.missing[0].id, doc.id);
}

#[test]
fn a_hash_shared_by_two_vanished_items_matches_neither() {
    let env = env();
    let mut project = env.open();
    let a = add_doc(&mut project, &manuscript(), "A", "same text\n");
    let b = add_doc(&mut project, &manuscript(), "B", "same text\n");
    project.close();
    fs::remove_file(env.root.join("Manuscript/A.md")).unwrap();
    fs::remove_file(env.root.join("Manuscript/B.md")).unwrap();
    env.write("Manuscript/C.md", "same text\n");

    let project = env.open();
    let tree = project.binder_get();
    assert_eq!(names(&tree.manuscript), ["C.md"]);
    assert!(tree.manuscript[0].id != a.id && tree.manuscript[0].id != b.id);
    assert_eq!(tree.missing.len(), 2);
}

#[test]
fn an_empty_file_is_never_matched_by_hash() {
    let env = env();
    let mut project = env.open();
    let doc = project
        .item_create(&manuscript(), None, ItemKind::Document, Some("Blank"))
        .unwrap();
    project.close();
    fs::remove_file(env.root.join("Manuscript/Blank.md")).unwrap();
    env.write("Manuscript/Other.md", "");

    let project = env.open();
    let tree = project.binder_get();
    assert_ne!(tree.manuscript[0].id, doc.id);
    assert_eq!(tree.missing[0].id, doc.id);
}

#[test]
fn a_renamed_and_edited_file_is_a_new_item_and_the_old_one_is_missing() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "A", "alpha\n");
    project.close();
    fs::remove_file(env.root.join("Manuscript/A.md")).unwrap();
    env.write("Manuscript/Renamed.md", "alpha, edited\n");

    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(paths(&report.added), ["Manuscript/Renamed.md"]);
    assert_eq!(paths(&report.missing), ["Manuscript/A.md"]);
    let tree = project.binder_get();
    assert_ne!(tree.manuscript[0].id, doc.id);
    assert_eq!(tree.missing[0].id, doc.id);
}

// Step 5: a Folder renamed while closed.
#[test]
fn a_folder_renamed_while_closed_keeps_its_id_and_its_children_in_order() {
    let env = env();
    let mut project = env.open();
    add_doc(&mut project, &manuscript(), "Before", "before\n");
    let folder = add_folder(&mut project, &manuscript(), "Part 1");
    let inside = Parent::Item(folder.id.clone());
    let one = add_doc(&mut project, &inside, "Zed", "zed\n");
    let two = add_doc(&mut project, &inside, "Alpha", "alpha\n");
    project.close();
    fs::rename(
        env.root.join("Manuscript/Part 1"),
        env.root.join("Manuscript/Act 1"),
    )
    .unwrap();

    let project = env.open();
    let report = project.open_report().clone();
    assert!(report.added.is_empty() && report.missing.is_empty());
    let tree = project.binder_get();
    assert_eq!(names(&tree.manuscript), ["Before.md", "Act 1"]);
    assert_eq!(tree.manuscript[1].id, folder.id);
    let kids = tree.manuscript[1].children.as_ref().unwrap();
    assert_eq!(kids[0].id, one.id);
    assert_eq!(kids[1].id, two.id);
}

#[test]
fn a_nested_folder_rename_keeps_every_folder_id() {
    let env = env();
    let mut project = env.open();
    let outer = add_folder(&mut project, &manuscript(), "Outer");
    let inner = add_folder(&mut project, &Parent::Item(outer.id.clone()), "Inner");
    let doc = add_doc(
        &mut project,
        &Parent::Item(inner.id.clone()),
        "Deep",
        "deep\n",
    );
    project.close();
    fs::rename(
        env.root.join("Manuscript/Outer"),
        env.root.join("Manuscript/Renamed"),
    )
    .unwrap();

    let project = env.open();
    let tree = project.binder_get();
    assert_eq!(tree.manuscript[0].id, outer.id);
    let inner_node = &tree.manuscript[0].children.as_ref().unwrap()[0];
    assert_eq!(inner_node.id, inner.id);
    assert_eq!(inner_node.children.as_ref().unwrap()[0].id, doc.id);
    assert!(tree.missing.is_empty());
}

#[test]
fn a_folder_whose_files_split_between_two_old_folders_is_new() {
    let env = env();
    let mut project = env.open();
    let f1 = add_folder(&mut project, &manuscript(), "One");
    let f2 = add_folder(&mut project, &manuscript(), "Two");
    add_doc(&mut project, &Parent::Item(f1.id.clone()), "a", "aaa\n");
    add_doc(&mut project, &Parent::Item(f2.id.clone()), "b", "bbb\n");
    project.close();
    fs::create_dir(env.root.join("Manuscript/Merged")).unwrap();
    fs::rename(
        env.root.join("Manuscript/One/a.md"),
        env.root.join("Manuscript/Merged/a.md"),
    )
    .unwrap();
    fs::rename(
        env.root.join("Manuscript/Two/b.md"),
        env.root.join("Manuscript/Merged/b.md"),
    )
    .unwrap();

    let project = env.open();
    let tree = project.binder_get();
    let merged = tree.manuscript.iter().find(|n| n.name == "Merged").unwrap();
    assert!(merged.id != f1.id && merged.id != f2.id);
    assert_eq!(merged.children.as_ref().unwrap().len(), 2);
}

#[test]
fn a_renamed_empty_folder_is_recreated_and_the_new_one_is_new() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Empty");
    project.close();
    fs::rename(
        env.root.join("Manuscript/Empty"),
        env.root.join("Manuscript/Other"),
    )
    .unwrap();

    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(paths(&report.recreated), ["Manuscript/Empty"]);
    assert!(env.root.join("Manuscript/Empty").is_dir());
    let tree = project.binder_get();
    assert_eq!(names(&tree.manuscript), ["Empty", "Other"]);
    assert_eq!(tree.manuscript[0].id, folder.id);
    assert_ne!(tree.manuscript[1].id, folder.id);
    assert!(tree.missing.is_empty());
}

// Step 6: new entries.
#[test]
fn new_entries_get_ids_and_append_in_name_order() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Part 1");
    let known = add_doc(
        &mut project,
        &Parent::Item(folder.id.clone()),
        "Known",
        "known\n",
    );
    project.close();
    env.write("Manuscript/Part 1/zebra.md", "z\n");
    env.write("Manuscript/Part 1/Apple.md", "a\n");
    env.write("Manuscript/Part 1/mango.md", "m\n");
    env.write("Manuscript/Part 1/Sub/inner.md", "i\n");
    env.write("Research/Notes.pdf", "pdf bytes");

    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(report.added.len(), 6);
    let tree = project.binder_get();
    let kids = tree.manuscript[0].children.as_ref().unwrap();
    assert_eq!(
        names(kids),
        ["Known.md", "Apple.md", "mango.md", "Sub", "zebra.md"]
    );
    assert_eq!(kids[0].id, known.id);
    assert_eq!(kids[3].children.as_ref().unwrap()[0].name, "inner.md");
    assert_eq!(names(&tree.research), ["Notes.pdf"]);
    let mut ids: Vec<&str> = vec![&tree.research[0].id, &kids[3].id];
    ids.extend(kids.iter().map(|n| n.id.as_str()));
    ids.sort_unstable();
    ids.dedup();
    assert_eq!(ids.len(), 6);
    assert!(ids.iter().all(|id| id.len() == 26));
}

#[test]
fn dot_names_and_root_files_are_skipped() {
    let env = env();
    env.write("Manuscript/.DS_Store", "junk");
    env.write("Manuscript/.obsidian/app.json", "{}");
    env.write("README.md", "root file");
    env.write(".obsidian/workspace.json", "{}");
    let project = env.open();
    assert!(project.open_report().is_empty());
    assert!(project.binder_get().manuscript.is_empty());
}

#[test]
fn the_folder_text_file_is_not_a_child() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Part 1");
    add_doc(
        &mut project,
        &Parent::Item(folder.id.clone()),
        "Real",
        "r\n",
    );
    project.close();
    env.write(
        "Manuscript/Part 1/part 1.md",
        "---\nstatus: draft\n---\nFolder text\n",
    );
    env.write("Manuscript/Manuscript.md", "an ordinary document\n");

    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(paths(&report.added), ["Manuscript/Manuscript.md"]);
    let tree = project.binder_get();
    let part = tree.manuscript.iter().find(|n| n.name == "Part 1").unwrap();
    assert_eq!(names(part.children.as_ref().unwrap()), ["Real.md"]);
}

// Step 7 and 8: vanished Items.
#[test]
fn a_vanished_empty_folder_is_recreated_not_missing() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Empty");
    project.close();
    fs::remove_dir(env.root.join("Manuscript/Empty")).unwrap();

    let project = env.open();
    assert_eq!(
        paths(&project.open_report().recreated),
        ["Manuscript/Empty"]
    );
    assert!(env.root.join("Manuscript/Empty").is_dir());
    let tree = project.binder_get();
    assert_eq!(tree.manuscript[0].id, folder.id);
    assert!(tree.missing.is_empty());
}

#[test]
fn a_vanished_item_joins_missing_and_its_notes_stay() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "Gone", "gone soon\n");
    project.close();
    let notes = env.root.join(format!(".lazuli/notes/{}.md", doc.id));
    fs::create_dir_all(notes.parent().unwrap()).unwrap();
    fs::write(&notes, "my notes\n").unwrap();
    fs::remove_file(env.root.join("Manuscript/Gone.md")).unwrap();

    let project = env.open();
    assert_eq!(
        paths(&project.open_report().missing),
        ["Manuscript/Gone.md"]
    );
    assert_eq!(project.binder_get().missing[0].id, doc.id);
    assert_eq!(fs::read_to_string(&notes).unwrap(), "my notes\n");
}

#[test]
fn a_vanished_folder_with_children_takes_them_into_missing() {
    let env = env();
    let mut project = env.open();
    let folder = add_folder(&mut project, &manuscript(), "Part 1");
    let doc = add_doc(&mut project, &Parent::Item(folder.id.clone()), "A", "a\n");
    project.close();
    fs::remove_dir_all(env.root.join("Manuscript/Part 1")).unwrap();

    let project = env.open();
    let binder = project.binder_get();
    assert!(binder.manuscript.is_empty());
    let ids: Vec<&str> = binder.missing.iter().map(|m| m.id.as_str()).collect();
    assert_eq!(ids, [folder.id.as_str(), doc.id.as_str()]);
    assert_eq!(binder.missing[1].parent, folder.id);
    assert_eq!(binder.missing[1].path, "Manuscript/Part 1/A.md");
}

#[test]
fn a_missing_section_folder_is_recreated_and_its_items_go_missing() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(
        &mut project,
        &Parent::Section(Section::Research),
        "Note",
        "n\n",
    );
    project.close();
    fs::remove_dir_all(env.root.join("Research")).unwrap();

    let project = env.open();
    assert!(env.root.join("Research").is_dir());
    let binder = project.binder_get();
    assert!(binder.research.is_empty());
    assert_eq!(binder.missing[0].id, doc.id);
    assert_eq!(binder.missing[0].parent, "research");
}

// Step 9: outside edits.
#[test]
fn an_outside_edit_is_reported_but_leaves_binder_json_alone() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "A", "alpha\n");
    project.close();
    let binder_before = env.binder_bytes();
    fs::write(env.root.join("Manuscript/A.md"), "alpha, edited\n").unwrap();

    let project = env.open();
    let report = project.open_report().clone();
    assert_eq!(paths(&report.edited), ["Manuscript/A.md"]);
    assert_eq!(report.edited[0].id, doc.id);
    assert!(!report.binder_changed);
    project.close();
    assert_eq!(env.binder_bytes(), binder_before);
    assert!(env
        .index_text()
        .contains(&lazuli_core::index::hash_bytes(b"alpha, edited\n")));

    let project = env.open();
    assert!(project.open_report().is_empty());
}

// The hash cache.
#[test]
fn a_missing_index_is_rebuilt_without_losing_ids_that_steps_one_to_three_keep() {
    let env = env();
    let mut project = env.open();
    let kept = add_doc(&mut project, &manuscript(), "Kept", "kept\n");
    let back = add_doc(&mut project, &manuscript(), "Back", "back\n");
    let renamed = add_doc(&mut project, &manuscript(), "Old name", "renamed\n");
    project.close();
    fs::remove_file(env.root.join("Manuscript/Back.md")).unwrap();
    let project = env.open();
    project.close();
    env.write("Manuscript/Back.md", "back, rewritten\n");
    fs::rename(
        env.root.join("Manuscript/Old name.md"),
        env.root.join("Manuscript/New name.md"),
    )
    .unwrap();
    fs::remove_file(env.root.join(".lazuli/index.json")).unwrap();

    let project = env.open();
    let tree = project.binder_get();
    let by_name = |name: &str| {
        tree.manuscript
            .iter()
            .find(|n| n.name == name)
            .map(|n| n.id.clone())
    };
    assert_eq!(by_name("Kept.md"), Some(kept.id));
    assert_eq!(by_name("Back.md"), Some(back.id));
    assert_ne!(by_name("New name.md"), Some(renamed.id.clone()));
    assert!(tree.missing.iter().any(|m| m.id == renamed.id));
    project.close();
    assert!(env.root.join(".lazuli/index.json").is_file());
}

#[test]
fn a_damaged_index_is_rebuilt_and_rewritten() {
    let env = env();
    let mut project = env.open();
    let kept = add_doc(&mut project, &manuscript(), "Kept", "kept\n");
    project.close();
    fs::write(env.root.join(".lazuli/index.json"), "{ not json").unwrap();

    let project = env.open();
    assert_eq!(project.binder_get().manuscript[0].id, kept.id);
    project.close();
    let rewritten: serde_json::Value = serde_json::from_str(&env.index_text()).unwrap();
    assert_eq!(
        rewritten[&kept.id],
        lazuli_core::index::hash_bytes(b"kept\n")
    );
}

// The Obsidian fixture.
fn copy_dir(from: &Path, to: &Path) {
    fs::create_dir_all(to).unwrap();
    for entry in fs::read_dir(from).unwrap() {
        let entry = entry.unwrap();
        let target = to.join(entry.file_name());
        if entry.file_type().unwrap().is_dir() {
            copy_dir(&entry.path(), &target);
        } else {
            fs::copy(entry.path(), target).unwrap();
        }
    }
}

#[test]
fn the_obsidian_renamed_fixture_reconciles_to_the_expected_tree() {
    let fixture = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/obsidian-renamed");
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().join("Novel");
    copy_dir(&fixture, &root);
    let registry = Registry::default();
    let project = match registry.open(&root).unwrap() {
        OpenOutcome::Opened(p) => *p,
        _ => panic!(),
    };
    let report: &ReconcileReport = project.open_report();
    let mut renamed: Vec<(String, String)> = report
        .renamed
        .iter()
        .map(|r| (r.from.clone(), r.to.clone()))
        .collect();
    renamed.sort();
    assert_eq!(
        renamed,
        [
            (
                "Manuscript/Epilogue.md".into(),
                "Manuscript/Epilogue (draft).md".into()
            ),
            ("Manuscript/Part 1".into(), "Manuscript/Act One".into()),
            (
                "Manuscript/Part 1/Chapter 1.md".into(),
                "Manuscript/Act One/Chapter 1.md".into()
            ),
        ]
    );
    let mut added = paths(&report.added);
    added.sort_unstable();
    assert_eq!(
        added,
        ["Manuscript/Act One/Chapter Two.md", "Research/Lyon.md"]
    );
    let mut missing = paths(&report.missing);
    missing.sort_unstable();
    assert_eq!(
        missing,
        [
            "Manuscript/Part 1/Chapter 2.md",
            "Manuscript/Part 1/Chapter 3.md"
        ]
    );

    let tree = project.binder_get();
    assert_eq!(names(&tree.manuscript), ["Act One", "Epilogue (draft).md"]);
    assert_eq!(tree.manuscript[0].id, "01JFRECON00000000000PART01");
    let kids = tree.manuscript[0].children.as_ref().unwrap();
    assert_eq!(names(kids), ["Chapter 1.md", "Chapter Two.md"]);
    assert_eq!(kids[0].id, "01JFRECON00000000000CHAP01");
    assert_eq!(tree.manuscript[1].id, "01JFRECON0000000000000EPI1");
    assert_eq!(names(&tree.research), ["Paris.md", "Lyon.md"]);
    let missing_ids: Vec<&str> = tree.missing.iter().map(|m| m.id.as_str()).collect();
    assert_eq!(
        missing_ids,
        ["01JFRECON00000000000CHAP02", "01JFRECON00000000000CHAP03"]
    );
}

// Writing.
#[test]
fn a_second_run_reports_nothing_and_does_not_rewrite_binder_json() {
    let env = env();
    let mut project = env.open();
    add_doc(&mut project, &manuscript(), "A", "a\n");
    project.close();
    env.write("Manuscript/New.md", "new\n");

    let mut project = env.open();
    assert_eq!(project.open_report().added.len(), 1);
    let before = env.binder_bytes();
    let modified = fs::metadata(env.root.join(".lazuli/binder.json"))
        .unwrap()
        .modified()
        .unwrap();
    let again = project.reconcile().unwrap();
    assert!(again.is_empty());
    assert_eq!(env.binder_bytes(), before);
    assert_eq!(
        fs::metadata(env.root.join(".lazuli/binder.json"))
            .unwrap()
            .modified()
            .unwrap(),
        modified
    );
}

#[test]
fn keys_lazuli_does_not_know_survive_a_reconcile_that_writes() {
    let env = env();
    let mut text = binder_of(&env);
    text.extra
        .insert("futureKey".into(), serde_json::json!({ "keep": true }));
    fs::write(
        env.root.join(".lazuli/binder.json"),
        serde_json::to_string_pretty(&text).unwrap(),
    )
    .unwrap();
    env.write("Manuscript/New.md", "new\n");
    let project = env.open();
    project.close();
    assert_eq!(binder_of(&env).extra["futureKey"]["keep"], true);
}

#[test]
fn unknown_keys_on_an_item_survive_going_missing_and_coming_back() {
    let env = env();
    let mut project = env.open();
    let doc = add_doc(&mut project, &manuscript(), "One", "first\n");
    project.close();
    let mut tree = binder_of(&env);
    tree.manuscript[0]
        .extra
        .insert("futureKey".into(), serde_json::json!(7));
    fs::write(
        env.root.join(".lazuli/binder.json"),
        serde_json::to_string_pretty(&tree).unwrap(),
    )
    .unwrap();

    let saved = fs::read(env.root.join("Manuscript/One.md")).unwrap();
    fs::remove_file(env.root.join("Manuscript/One.md")).unwrap();
    let project = env.open();
    assert_eq!(project.open_report().missing.len(), 1);
    project.close();
    assert_eq!(binder_of(&env).missing[0].extra["futureKey"], 7);

    fs::write(env.root.join("Manuscript/One.md"), saved).unwrap();
    let project = env.open();
    project.close();
    let back = binder_of(&env);
    assert_eq!(back.manuscript[0].id, doc.id);
    assert_eq!(back.manuscript[0].extra["futureKey"], 7);
}
