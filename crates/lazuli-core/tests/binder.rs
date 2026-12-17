use lazuli_core::binder::{Binder, DirTrash, ItemKind, Node, Parent, Section};
use lazuli_core::project::{Project, Registry};
use lazuli_core::CoreError;
use std::fs;
use std::path::{Path, PathBuf};

const MS: Parent = Parent::Section(Section::Manuscript);
const RS: Parent = Parent::Section(Section::Research);

fn new_project() -> (tempfile::TempDir, Project) {
    let dir = tempfile::tempdir().unwrap();
    let project = Registry::default().create(dir.path(), "Novel").unwrap();
    (dir, project)
}

fn doc(p: &mut Project, parent: &Parent, name: &str) -> Node {
    p.item_create(parent, None, ItemKind::Document, Some(name))
        .unwrap()
}

fn folder(p: &mut Project, parent: &Parent, name: &str) -> Node {
    p.item_create(parent, None, ItemKind::Folder, Some(name))
        .unwrap()
}

fn item(id: &str) -> Parent {
    Parent::Item(id.to_string())
}

fn names(list: &[Node]) -> Vec<&str> {
    list.iter().map(|n| n.name.as_str()).collect()
}

/// Every file and folder under the section folders and `.lazuli`, with contents of files.
fn disk(root: &Path) -> Vec<(String, Option<Vec<u8>>)> {
    fn walk(base: &Path, dir: &Path, out: &mut Vec<(String, Option<Vec<u8>>)>) {
        let mut entries: Vec<_> = fs::read_dir(dir).unwrap().flatten().collect();
        entries.sort_by_key(|e| e.file_name());
        for entry in entries {
            let rel = entry
                .path()
                .strip_prefix(base)
                .unwrap()
                .to_string_lossy()
                .replace('\\', "/");
            if entry.file_type().unwrap().is_dir() {
                out.push((rel, None));
                walk(base, &entry.path(), out);
            } else {
                out.push((rel, Some(fs::read(entry.path()).unwrap())));
            }
        }
    }
    let mut out = Vec::new();
    walk(root, root, &mut out);
    out
}

fn read_binder_file(root: &Path) -> Binder {
    serde_json::from_slice(&fs::read(root.join(".lazuli/binder.json")).unwrap()).unwrap()
}

#[test]
fn new_documents_are_untitled_then_numbered_with_distinct_ulids() {
    let (_dir, mut p) = new_project();
    let made: Vec<Node> = (0..3)
        .map(|_| p.item_create(&MS, None, ItemKind::Document, None).unwrap())
        .collect();
    assert_eq!(
        names(&made),
        ["Untitled.md", "Untitled 2.md", "Untitled 3.md"]
    );
    let ids: std::collections::HashSet<&str> = made.iter().map(|n| n.id.as_str()).collect();
    assert_eq!(ids.len(), 3);
    for n in &made {
        assert_eq!(n.id.len(), 26);
        assert!(n.id.chars().all(|c| c.is_ascii_alphanumeric()));
        assert!(n.children.is_none());
        let path = p.root().join("Manuscript").join(&n.name);
        assert_eq!(fs::read(path).unwrap(), b"");
    }
    assert_eq!(read_binder_file(p.root()), p.binder_get());
}

#[test]
fn untitled_skips_the_folders_own_name_inside_that_folder() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Untitled");
    let d = p
        .item_create(&item(&f.id), None, ItemKind::Document, None)
        .unwrap();
    assert_eq!(d.name, "Untitled 2.md");
}

#[test]
fn an_id_is_never_reused_after_trash_and_empty() {
    let (dir, mut p) = new_project();
    let first = doc(&mut p, &MS, "One");
    p.item_trash(&first.id).unwrap();
    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    p.trash_empty(&DirTrash::new(&bin)).unwrap();
    let again = doc(&mut p, &MS, "One");
    assert_ne!(first.id, again.id);
    let mut seen = std::collections::HashSet::from([first.id.clone(), again.id.clone()]);
    for round in 0..30 {
        let node = doc(&mut p, &MS, &format!("Round {round}"));
        assert!(seen.insert(node.id.clone()), "id {} was reused", node.id);
        p.item_trash(&node.id).unwrap();
        p.trash_empty(&DirTrash::new(&bin)).unwrap();
    }
    let index = fs::read_to_string(p.root().join(".lazuli/index.json")).unwrap();
    assert!(!index.contains(&first.id));
    assert!(index.contains(&again.id));
}

#[test]
fn create_places_the_item_at_the_index_and_inside_folders() {
    let (_dir, mut p) = new_project();
    doc(&mut p, &MS, "B");
    doc(&mut p, &MS, "C");
    let a = p
        .item_create(&MS, Some(0), ItemKind::Document, Some("A"))
        .unwrap();
    let far = p
        .item_create(&MS, Some(99), ItemKind::Document, Some("D"))
        .unwrap();
    let tree = p.binder_get();
    assert_eq!(names(&tree.manuscript), ["A.md", "B.md", "C.md", "D.md"]);
    assert_eq!(tree.manuscript[0].id, a.id);
    assert_eq!(tree.manuscript[3].id, far.id);

    let f = folder(&mut p, &RS, "Places");
    assert_eq!(f.children, Some(vec![]));
    assert!(p.root().join("Research/Places").is_dir());
    let inner = doc(&mut p, &item(&f.id), "Paris");
    assert!(p.root().join("Research/Places/Paris.md").is_file());
    assert_eq!(
        p.binder_get().research[0].children.as_ref().unwrap()[0].id,
        inner.id
    );
}

#[test]
fn create_refuses_bad_names_and_changes_nothing() {
    let (_dir, mut p) = new_project();
    let part = folder(&mut p, &MS, "Part 1");
    doc(&mut p, &MS, "Chapter");
    fs::write(p.root().join("Manuscript/Notes.md"), "not an item").unwrap();
    let before = (disk(p.root()), p.binder_get());

    let make = |p: &mut Project, parent: &Parent, kind, name: &str| {
        p.item_create(parent, None, kind, Some(name)).unwrap_err()
    };
    assert_eq!(
        make(&mut p, &MS, ItemKind::Document, "a/b"),
        CoreError::NameBlocked
    );
    assert_eq!(
        make(&mut p, &MS, ItemKind::Document, "chapter"),
        CoreError::NameTaken
    );
    assert_eq!(
        make(&mut p, &MS, ItemKind::Document, "notes"),
        CoreError::NameTaken,
        "case-only clash with a file that is not an Item"
    );
    assert_eq!(
        make(&mut p, &item(&part.id), ItemKind::Document, "part 1"),
        CoreError::NameBlocked,
        "Folder text name"
    );
    assert_eq!(
        make(&mut p, &MS, ItemKind::Folder, "Chapter.md"),
        CoreError::NameTaken
    );
    assert_eq!(
        make(
            &mut p,
            &Parent::Section(Section::Trash),
            ItemKind::Document,
            "X"
        ),
        CoreError::NotFound
    );
    assert_eq!(
        make(
            &mut p,
            &item("01HNOSUCHITEM000000000000"),
            ItemKind::Document,
            "X"
        ),
        CoreError::NotFound
    );
    assert_eq!((disk(p.root()), p.binder_get()), before);
}

#[test]
fn rename_changes_the_file_and_keeps_the_id() {
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "Old");
    fs::write(p.root().join("Manuscript/Old.md"), "text").unwrap();
    p.item_rename(&a.id, "New").unwrap();
    assert_eq!(
        fs::read(p.root().join("Manuscript/New.md")).unwrap(),
        b"text"
    );
    assert!(!p.root().join("Manuscript/Old.md").exists());
    let tree = p.binder_get();
    assert_eq!(tree.manuscript[0].id, a.id);
    assert_eq!(tree.manuscript[0].name, "New.md");
    assert_eq!(read_binder_file(p.root()), tree);
    p.item_rename(&a.id, "New").unwrap();
}

#[test]
fn rename_refuses_blocked_and_clashing_names_and_changes_nothing() {
    let (_dir, mut p) = new_project();
    let part = folder(&mut p, &MS, "Part 1");
    let ch = doc(&mut p, &item(&part.id), "Chapter 1");
    let other = doc(&mut p, &MS, "Other");
    doc(&mut p, &MS, "Taken");
    fs::write(p.root().join("Manuscript/Stray.md"), "x").unwrap();
    let before = (disk(p.root()), p.binder_get());

    assert_eq!(
        p.item_rename(&other.id, "bad?name"),
        Err(CoreError::NameBlocked)
    );
    assert_eq!(p.item_rename(&other.id, "CON"), Err(CoreError::NameBlocked));
    assert_eq!(p.item_rename(&other.id, ""), Err(CoreError::NameBlocked));
    assert_eq!(p.item_rename(&other.id, "TAKEN"), Err(CoreError::NameTaken));
    assert_eq!(
        p.item_rename(&other.id, "stray"),
        Err(CoreError::NameTaken),
        "a file that is not an Item"
    );
    assert_eq!(
        p.item_rename(&ch.id, "part 1"),
        Err(CoreError::NameBlocked),
        "Document named like its Folder"
    );
    assert_eq!(
        p.item_rename(&part.id, "chapter 1"),
        Err(CoreError::NameBlocked),
        "Folder named like its child Document"
    );
    assert_eq!(
        p.item_rename("01HNOSUCHITEM000000000000", "X"),
        Err(CoreError::NotFound)
    );
    assert_eq!((disk(p.root()), p.binder_get()), before);
}

#[test]
fn a_case_only_rename_goes_through_a_temporary_name() {
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "chapter one");
    p.item_rename(&a.id, "Chapter One").unwrap();
    let listing: Vec<String> = fs::read_dir(p.root().join("Manuscript"))
        .unwrap()
        .flatten()
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .collect();
    assert_eq!(listing, ["Chapter One.md"]);
    assert_eq!(p.binder_get().manuscript[0].name, "Chapter One.md");
}

#[test]
fn renaming_a_folder_renames_its_text_file_too() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Part 1");
    let child = doc(&mut p, &item(&f.id), "Chapter");
    fs::write(p.root().join("Manuscript/Part 1/Part 1.md"), "folder text").unwrap();
    p.item_rename(&f.id, "Act One").unwrap();
    assert_eq!(
        fs::read(p.root().join("Manuscript/Act One/Act One.md")).unwrap(),
        b"folder text"
    );
    assert!(!p.root().join("Manuscript/Act One/Part 1.md").exists());
    assert!(p.root().join("Manuscript/Act One/Chapter.md").is_file());
    assert_eq!(
        p.item_path(&child.id).unwrap(),
        "Manuscript/Act One/Chapter.md"
    );
}

#[test]
fn move_places_items_and_reorders_within_a_parent() {
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    let b = doc(&mut p, &MS, "B");
    let c = doc(&mut p, &MS, "C");
    p.item_move(&c.id, &MS, Some(0)).unwrap();
    assert_eq!(names(&p.binder_get().manuscript), ["C.md", "A.md", "B.md"]);
    p.item_move(&c.id, &MS, None).unwrap();
    assert_eq!(names(&p.binder_get().manuscript), ["A.md", "B.md", "C.md"]);
    p.item_move(&a.id, &MS, Some(1)).unwrap();
    assert_eq!(names(&p.binder_get().manuscript), ["B.md", "A.md", "C.md"]);

    let f = folder(&mut p, &RS, "Notes");
    p.item_move(&b.id, &item(&f.id), None).unwrap();
    assert!(p.root().join("Research/Notes/B.md").is_file());
    assert!(!p.root().join("Manuscript/B.md").exists());
    assert_eq!(p.item_path(&b.id).unwrap(), "Research/Notes/B.md");
    assert_eq!(read_binder_file(p.root()), p.binder_get());
}

#[test]
fn moving_a_folder_takes_its_children_along() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Part 1");
    let ch = doc(&mut p, &item(&f.id), "Chapter");
    let g = folder(&mut p, &RS, "Archive");
    p.item_move(&f.id, &item(&g.id), None).unwrap();
    assert!(p
        .root()
        .join("Research/Archive/Part 1/Chapter.md")
        .is_file());
    assert_eq!(
        p.item_path(&ch.id).unwrap(),
        "Research/Archive/Part 1/Chapter.md"
    );
}

#[test]
fn move_refuses_cycles_clashes_and_trash_and_changes_nothing() {
    let (_dir, mut p) = new_project();
    let outer = folder(&mut p, &MS, "Outer");
    let inner = folder(&mut p, &item(&outer.id), "Inner");
    let a = doc(&mut p, &MS, "A");
    let same = folder(&mut p, &RS, "Same");
    doc(&mut p, &item(&same.id), "A");
    let named = folder(&mut p, &RS, "A");
    fs::write(p.root().join("Research/Same/Stray.md"), "x").unwrap();
    let s = doc(&mut p, &MS, "stray");
    let before = (disk(p.root()), p.binder_get());

    assert_eq!(
        p.item_move(&outer.id, &item(&inner.id), None),
        Err(CoreError::NotFound),
        "into its own descendant"
    );
    assert_eq!(
        p.item_move(&outer.id, &item(&outer.id), None),
        Err(CoreError::NotFound),
        "into itself"
    );
    assert_eq!(
        p.item_move(&a.id, &item(&same.id), None),
        Err(CoreError::NameTaken)
    );
    assert_eq!(
        p.item_move(&s.id, &item(&same.id), None),
        Err(CoreError::NameTaken),
        "a file that is not an Item"
    );
    assert_eq!(
        p.item_move(&a.id, &item(&named.id), None),
        Err(CoreError::NameBlocked),
        "Document named like the Folder it would sit in"
    );
    assert_eq!(
        p.item_move(&a.id, &Parent::Section(Section::Trash), None),
        Err(CoreError::NotFound)
    );
    assert_eq!(
        p.item_move(&a.id, &item(&a.id), None),
        Err(CoreError::NotFound),
        "a Document is not a destination"
    );
    assert_eq!((disk(p.root()), p.binder_get()), before);
}

#[test]
fn trash_records_the_origin_and_clash_names_get_a_number() {
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "Old opening");
    let f = folder(&mut p, &MS, "Part 1");
    let b = doc(&mut p, &item(&f.id), "Old opening");
    p.item_trash(&a.id).unwrap();
    p.item_trash(&b.id).unwrap();
    assert!(p.root().join("Trash/Old opening.md").is_file());
    assert!(p.root().join("Trash/Old opening 2.md").is_file());
    let tree = p.binder_get();
    assert_eq!(names(&tree.trash), ["Old opening.md", "Old opening 2.md"]);
    let origin_a = tree.trash[0].origin.as_ref().unwrap();
    assert_eq!(origin_a.section, Section::Manuscript);
    assert_eq!(origin_a.parent, "manuscript");
    assert_eq!(origin_a.index, 0);
    assert_eq!(origin_a.name, "Old opening.md");
    let origin_b = tree.trash[1].origin.as_ref().unwrap();
    assert_eq!(origin_b.parent, f.id);
    assert_eq!(origin_b.name, "Old opening.md");
    assert_eq!(names(&tree.manuscript), ["Part 1"]);
    assert_eq!(read_binder_file(p.root()), tree);
}

#[test]
fn trashing_a_folder_keeps_its_children_and_ids() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Part 1");
    let ch = doc(&mut p, &item(&f.id), "Chapter");
    p.item_trash(&f.id).unwrap();
    assert!(p.root().join("Trash/Part 1/Chapter.md").is_file());
    assert_eq!(p.item_path(&ch.id).unwrap(), "Trash/Part 1/Chapter.md");
    assert!(p.binder_get().trash[0].children.as_ref().unwrap()[0]
        .origin
        .is_none());
}

#[test]
fn items_in_the_trash_refuse_rename_move_and_trash() {
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    p.item_trash(&a.id).unwrap();
    let before = (disk(p.root()), p.binder_get());
    assert_eq!(p.item_trash(&a.id), Err(CoreError::NotFound));
    assert_eq!(p.item_rename(&a.id, "B"), Err(CoreError::NotFound));
    assert_eq!(p.item_move(&a.id, &MS, None), Err(CoreError::NotFound));
    assert_eq!((disk(p.root()), p.binder_get()), before);
}

#[test]
fn put_back_restores_place_name_and_id() {
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    let b = doc(&mut p, &MS, "B");
    let c = doc(&mut p, &MS, "C");
    p.item_trash(&b.id).unwrap();
    p.item_put_back(&b.id).unwrap();
    let tree = p.binder_get();
    assert_eq!(names(&tree.manuscript), ["A.md", "B.md", "C.md"]);
    assert_eq!(tree.manuscript[1].id, b.id);
    assert!(tree.manuscript[1].origin.is_none());
    assert!(tree.trash.is_empty());
    assert!(p.root().join("Manuscript/B.md").is_file());
    let _ = (a, c);
}

#[test]
fn put_back_goes_into_the_old_folder_and_survives_a_name_clash() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Part 1");
    let x = doc(&mut p, &item(&f.id), "X");
    p.item_trash(&x.id).unwrap();
    let blocker = doc(&mut p, &item(&f.id), "x");
    p.item_put_back(&x.id).unwrap();
    let tree = p.binder_get();
    let kids = tree.manuscript[0].children.as_ref().unwrap();
    assert_eq!(names(kids), ["X 2.md", "x.md"], "back at its old index");
    assert_eq!(kids[0].id, x.id, "the Item keeps its id");
    assert_eq!(kids[1].id, blocker.id);
    assert!(p.root().join("Manuscript/Part 1/X 2.md").is_file());
}

#[test]
fn put_back_with_the_parent_gone_goes_to_the_end_of_the_section() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &RS, "Gone");
    let x = doc(&mut p, &item(&f.id), "X");
    doc(&mut p, &RS, "Stay");
    p.item_trash(&x.id).unwrap();
    p.item_trash(&f.id).unwrap();
    p.item_put_back(&x.id).unwrap();
    let tree = p.binder_get();
    assert_eq!(names(&tree.research), ["Stay.md", "X.md"]);
}

#[test]
fn put_back_refuses_anything_not_at_the_top_of_the_trash() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "F");
    let c = doc(&mut p, &item(&f.id), "C");
    let live = doc(&mut p, &MS, "Live");
    p.item_trash(&f.id).unwrap();
    assert_eq!(p.item_put_back(&c.id), Err(CoreError::NotFound));
    assert_eq!(p.item_put_back(&live.id), Err(CoreError::NotFound));
}

#[test]
fn empty_trash_moves_files_notes_and_snapshots_to_the_injected_trash() {
    let (dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Part 1");
    let ch = doc(&mut p, &item(&f.id), "Chapter");
    let keep = doc(&mut p, &MS, "Keep");
    let lazuli = p.root().join(".lazuli");
    fs::create_dir_all(lazuli.join("notes")).unwrap();
    fs::write(lazuli.join(format!("notes/{}.md", ch.id)), "note").unwrap();
    fs::write(lazuli.join(format!("notes/{}.md", keep.id)), "keep note").unwrap();
    fs::create_dir_all(lazuli.join(format!("snapshots/{}", ch.id))).unwrap();
    fs::write(lazuli.join(format!("snapshots/{}/s.md", ch.id)), "snap").unwrap();
    p.item_trash(&f.id).unwrap();
    fs::write(p.root().join("Trash/Stray.txt"), "stray").unwrap();

    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    let count = p.trash_empty(&DirTrash::new(&bin)).unwrap();
    assert_eq!(count, 2);

    let trash_dir = p.root().join("Trash");
    assert_eq!(fs::read_dir(&trash_dir).unwrap().count(), 0);
    assert!(p.binder_get().trash.is_empty());
    assert!(!lazuli.join(format!("notes/{}.md", ch.id)).exists());
    assert!(!lazuli.join(format!("snapshots/{}", ch.id)).exists());
    assert!(lazuli.join(format!("notes/{}.md", keep.id)).exists());
    assert!(p.root().join("Manuscript/Keep.md").is_file());
    let moved: Vec<String> = fs::read_dir(&bin)
        .unwrap()
        .flatten()
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .collect();
    assert_eq!(
        moved.len(),
        4,
        "folder, stray file, note, snapshot folder: {moved:?}"
    );
    assert_eq!(read_binder_file(p.root()), p.binder_get());
    let index = fs::read_to_string(lazuli.join("index.json")).unwrap();
    assert!(!index.contains(&ch.id));
}

#[test]
fn empty_trash_keeps_what_it_could_not_move() {
    struct Failing(PathBuf);
    impl lazuli_core::binder::Trasher for Failing {
        fn trash(&self, path: &Path) -> Result<(), CoreError> {
            if path.file_name().is_some_and(|n| n == "B.md") {
                return Err(CoreError::Io {
                    message: "refused".into(),
                });
            }
            DirTrash::new(&self.0).trash(path)
        }
    }
    let (dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    let b = doc(&mut p, &MS, "B");
    p.item_trash(&a.id).unwrap();
    p.item_trash(&b.id).unwrap();
    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    assert!(p.trash_empty(&Failing(bin)).is_err());
    assert_eq!(names(&p.binder_get().trash), ["B.md"]);
    assert!(p.root().join("Trash/B.md").is_file());
    assert_eq!(read_binder_file(p.root()), p.binder_get());
}

#[test]
fn trash_remove_takes_one_item_with_its_notes_and_snapshots() {
    let (dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    let b = doc(&mut p, &MS, "B");
    let lazuli = p.root().join(".lazuli");
    fs::create_dir_all(lazuli.join("notes")).unwrap();
    fs::write(lazuli.join(format!("notes/{}.md", a.id)), "note").unwrap();
    fs::write(lazuli.join(format!("notes/{}.md", b.id)), "keep note").unwrap();
    fs::create_dir_all(lazuli.join(format!("snapshots/{}", a.id))).unwrap();
    fs::write(lazuli.join(format!("snapshots/{}/s.md", a.id)), "snap").unwrap();
    p.item_trash(&a.id).unwrap();
    p.item_trash(&b.id).unwrap();

    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    p.trash_remove(&a.id, &DirTrash::new(&bin)).unwrap();

    assert_eq!(names(&p.binder_get().trash), ["B.md"]);
    assert!(!p.root().join("Trash/A.md").exists());
    assert!(p.root().join("Trash/B.md").is_file());
    assert!(!lazuli.join(format!("notes/{}.md", a.id)).exists());
    assert!(!lazuli.join(format!("snapshots/{}", a.id)).exists());
    assert!(lazuli.join(format!("notes/{}.md", b.id)).exists());
    assert_eq!(fs::read_dir(&bin).unwrap().count(), 3);
    assert_eq!(read_binder_file(p.root()), p.binder_get());
    let index = fs::read_to_string(lazuli.join("index.json")).unwrap();
    assert!(!index.contains(&a.id));
    assert_eq!(p.item_path(&a.id), Err(CoreError::NotFound));
}

#[test]
fn trash_remove_takes_a_folder_and_every_id_inside() {
    let (dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Part 1");
    let ch = doc(&mut p, &item(&f.id), "Chapter");
    p.item_trash(&f.id).unwrap();
    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    p.trash_remove(&f.id, &DirTrash::new(&bin)).unwrap();
    assert!(p.binder_get().trash.is_empty());
    assert!(!p.root().join("Trash/Part 1").exists());
    assert_eq!(p.item_path(&ch.id), Err(CoreError::NotFound));
}

#[test]
fn trash_remove_refuses_live_items_nested_rows_and_unknown_ids() {
    let (dir, mut p) = new_project();
    let live = doc(&mut p, &MS, "Live");
    let f = folder(&mut p, &MS, "Part 1");
    let ch = doc(&mut p, &item(&f.id), "Chapter");
    p.item_trash(&f.id).unwrap();
    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    let bin_trash = DirTrash::new(&bin);
    assert_eq!(
        p.trash_remove(&live.id, &bin_trash),
        Err(CoreError::NotFound)
    );
    assert_eq!(p.trash_remove(&ch.id, &bin_trash), Err(CoreError::NotFound));
    assert_eq!(p.trash_remove("nope", &bin_trash), Err(CoreError::NotFound));
    assert_eq!(fs::read_dir(&bin).unwrap().count(), 0);
    assert!(p.root().join("Manuscript/Live.md").is_file());
    assert!(p.root().join("Trash/Part 1/Chapter.md").is_file());
}

#[test]
fn trash_remove_keeps_the_item_when_the_move_fails() {
    struct Failing;
    impl lazuli_core::binder::Trasher for Failing {
        fn trash(&self, _: &Path) -> Result<(), CoreError> {
            Err(CoreError::Io {
                message: "refused".into(),
            })
        }
    }
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    p.item_trash(&a.id).unwrap();
    assert!(p.trash_remove(&a.id, &Failing).is_err());
    assert_eq!(names(&p.binder_get().trash), ["A.md"]);
    assert!(p.root().join("Trash/A.md").is_file());
    assert_eq!(read_binder_file(p.root()), p.binder_get());
}

#[test]
fn unknown_binder_keys_survive_a_write() {
    let (_dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    let path = p.root().join(".lazuli/binder.json");
    let mut value: serde_json::Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    value["future"] = serde_json::json!({ "x": 1 });
    value["manuscript"][0]["color"] = serde_json::json!("blue");
    fs::write(&path, serde_json::to_vec_pretty(&value).unwrap()).unwrap();
    drop(p);
    let mut p = match Registry::default()
        .open(_dir.path().join("Novel").as_path())
        .unwrap()
    {
        lazuli_core::project::OpenOutcome::Opened(p) => *p,
        _ => unreachable!(),
    };
    doc(&mut p, &MS, "B");
    let after: serde_json::Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    assert_eq!(after["future"], serde_json::json!({ "x": 1 }));
    assert_eq!(after["manuscript"][0]["id"], a.id.as_str());
    assert_eq!(after["manuscript"][0]["color"], "blue");
}

#[test]
fn the_documented_binder_json_parses_and_round_trips() {
    let text = r#"{
  "manuscript": [
    {
      "id": "01JF8Q2M3XKQ7V4S9T6W0YB1CD",
      "name": "Part 1",
      "children": [
        {
          "id": "01JF8Q2N5R2H8M1E4ZK9C7QX3A",
          "name": "Chapter 1.md"
        }
      ]
    }
  ],
  "research": [],
  "trash": [
    {
      "id": "01JF8Q2S4M8V2Q6E9C1X5RT7NA",
      "name": "Old opening.md",
      "origin": {
        "section": "manuscript",
        "parent": "manuscript",
        "index": 0,
        "name": "Old opening.md"
      }
    }
  ],
  "missing": [
    {
      "id": "01JF8Q2T9D3H5K7N1W4B6ZQ2YC",
      "path": "Manuscript/Part 1/Chapter 3.md",
      "parent": "01JF8Q2M3XKQ7V4S9T6W0YB1CD",
      "index": 2
    }
  ]
}
"#;
    let tree: Binder = serde_json::from_str(text).unwrap();
    assert_eq!(tree.trash[0].origin.as_ref().unwrap().index, 0);
    assert_eq!(tree.missing[0].index, 2);
    let mut again = serde_json::to_string_pretty(&tree).unwrap();
    again.push('\n');
    assert_eq!(again, text);
}

#[test]
fn binder_json_for_a_small_project_matches_the_snapshot() {
    let (_dir, mut p) = new_project();
    let part = folder(&mut p, &MS, "Part 1");
    doc(&mut p, &item(&part.id), "Chapter 1");
    let two = doc(&mut p, &item(&part.id), "Chapter 2");
    doc(&mut p, &MS, "Epilogue");
    doc(&mut p, &RS, "Paris");
    let old = doc(&mut p, &MS, "Old opening");
    p.item_move(&two.id, &item(&part.id), Some(0)).unwrap();
    p.item_trash(&old.id).unwrap();
    let mut text = fs::read_to_string(p.root().join(".lazuli/binder.json")).unwrap();
    for (n, id) in all_ids(&p.binder_get()).iter().enumerate() {
        text = text.replace(id.as_str(), &format!("ID{:02}", n + 1));
    }
    insta::assert_snapshot!(text);
}

fn all_ids(tree: &Binder) -> Vec<String> {
    fn walk(list: &[Node], out: &mut Vec<String>) {
        for n in list {
            out.push(n.id.clone());
            if let Some(c) = &n.children {
                walk(c, out);
            }
        }
    }
    let mut out = Vec::new();
    for list in [&tree.manuscript, &tree.research, &tree.trash] {
        walk(list, &mut out);
    }
    out
}

#[test]
fn items_resolve_by_path_and_by_id() {
    let (_dir, mut p) = new_project();
    let f = folder(&mut p, &MS, "Part 1");
    let c = doc(&mut p, &item(&f.id), "Chapter 1");
    assert_eq!(
        p.resolve_item("Manuscript/Part 1/Chapter 1.md").unwrap(),
        c.id
    );
    assert_eq!(p.resolve_item("Manuscript/Part 1/Chapter 1").unwrap(), c.id);
    assert_eq!(p.resolve_item(&format!("id:{}", c.id)).unwrap(), c.id);
    assert_eq!(
        p.resolve_item("Manuscript/Nope.md"),
        Err(CoreError::NotFound)
    );
    assert_eq!(p.resolve_item("Manuscript"), Err(CoreError::NotFound));
    assert_eq!(p.resolve_parent("Research").unwrap(), RS);
    assert_eq!(p.resolve_parent("Manuscript/Part 1").unwrap(), item(&f.id));
    assert_eq!(
        p.resolve_parent("Manuscript/Part 1/Chapter 1.md"),
        Ok(item(&c.id))
    );
}

#[test]
fn empty_trash_keeps_the_pruned_tree_when_binder_json_cannot_be_written() {
    let (dir, mut p) = new_project();
    let a = doc(&mut p, &MS, "A");
    let b = doc(&mut p, &MS, "B");
    p.item_trash(&a.id).unwrap();
    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    let binder_file = p.root().join(".lazuli/binder.json");
    fs::remove_file(&binder_file).unwrap();
    fs::create_dir(&binder_file).unwrap();

    assert!(p.trash_empty(&DirTrash::new(&bin)).is_err());
    assert_eq!(
        fs::read_dir(&bin).unwrap().count(),
        1,
        "the file is already gone"
    );
    assert!(p.binder_get().trash.is_empty(), "the tree matches the disk");

    fs::remove_dir(&binder_file).unwrap();
    p.item_trash(&b.id).unwrap();
    let written = fs::read_to_string(&binder_file).unwrap();
    assert!(
        !written.contains(&a.id),
        "the next write drops the emptied Item"
    );
}

#[test]
fn a_multibyte_name_with_another_extension_is_not_a_document() {
    let (_dir, mut p) = new_project();
    fs::write(p.root().join("Manuscript/éé.x"), "text").unwrap();
    p.reconcile().unwrap();
    let id = p.binder_get().manuscript[0].id.clone();
    assert!(!p.binder_get().manuscript[0].is_document());
    p.item_rename(&id, "ée.x").unwrap();
    assert_eq!(p.binder_get().manuscript[0].name, "ée.x");
}

/// A Project with a Document that links to `Target` by path, so every move of `Target` has links to
/// rewrite and a journal to drop, and `binder.json` turned into a folder so the next write fails.
/// Returns the Project, `Target` and the `binder.json` path.
fn project_whose_binder_json_cannot_be_written() -> (tempfile::TempDir, Project, Node, PathBuf) {
    let (dir, mut p) = new_project();
    let target = doc(&mut p, &MS, "Target");
    doc(&mut p, &MS, "Source");
    fs::write(
        p.root().join("Manuscript/Source.md"),
        "see [[Manuscript/Target]]\n",
    )
    .unwrap();
    p.reconcile().unwrap();
    let binder_file = p.root().join(".lazuli/binder.json");
    fs::remove_file(&binder_file).unwrap();
    fs::create_dir(&binder_file).unwrap();
    (dir, p, target, binder_file)
}

fn assert_refused_and_rolled_back(
    p: &Project,
    before_tree: &Binder,
    before_disk: &[(String, Option<Vec<u8>>)],
) {
    assert_eq!(&p.binder_get(), before_tree, "the tree is back");
    assert_eq!(
        disk(p.root()),
        before_disk,
        "the disk is back, with no journal left"
    );
}

#[test]
fn a_failed_binder_write_rolls_back_a_rename_and_drops_its_journal() {
    let (_dir, mut p, target, _file) = project_whose_binder_json_cannot_be_written();
    let (tree, files) = (p.binder_get(), disk(p.root()));
    assert!(p.item_rename(&target.id, "Renamed").is_err());
    assert_refused_and_rolled_back(&p, &tree, &files);
}

#[test]
fn a_failed_binder_write_rolls_back_a_folder_rename_and_its_text_file() {
    let (_dir, mut p, _target, file) = project_whose_binder_json_cannot_be_written();
    fs::remove_dir(&file).unwrap();
    let part = folder(&mut p, &MS, "Part");
    fs::write(p.root().join("Manuscript/Part/Part.md"), "text").unwrap();
    fs::remove_file(&file).unwrap();
    fs::create_dir(&file).unwrap();
    let (tree, files) = (p.binder_get(), disk(p.root()));
    assert!(p.item_rename(&part.id, "Act").is_err());
    assert_refused_and_rolled_back(&p, &tree, &files);
}

#[test]
fn a_failed_binder_write_rolls_back_a_move_and_drops_its_journal() {
    let (_dir, mut p, target, file) = project_whose_binder_json_cannot_be_written();
    fs::remove_dir(&file).unwrap();
    let part = folder(&mut p, &MS, "Part");
    fs::remove_file(&file).unwrap();
    fs::create_dir(&file).unwrap();
    let (tree, files) = (p.binder_get(), disk(p.root()));
    assert!(p.item_move(&target.id, &item(&part.id), None).is_err());
    assert_refused_and_rolled_back(&p, &tree, &files);
}

#[test]
fn a_failed_binder_write_rolls_back_a_reorder() {
    let (_dir, mut p, target, _file) = project_whose_binder_json_cannot_be_written();
    let (tree, files) = (p.binder_get(), disk(p.root()));
    assert!(p.item_move(&target.id, &MS, Some(1)).is_err());
    assert_refused_and_rolled_back(&p, &tree, &files);
}

#[test]
fn a_failed_binder_write_rolls_back_a_trash_and_drops_its_journal() {
    let (_dir, mut p, target, _file) = project_whose_binder_json_cannot_be_written();
    let (tree, files) = (p.binder_get(), disk(p.root()));
    assert!(p.item_trash(&target.id).is_err());
    assert_refused_and_rolled_back(&p, &tree, &files);
}

#[test]
fn a_failed_binder_write_rolls_back_a_put_back_and_drops_its_journal() {
    let (_dir, mut p, target, file) = project_whose_binder_json_cannot_be_written();
    fs::remove_dir(&file).unwrap();
    p.item_trash(&target.id).unwrap();
    fs::write(
        p.root().join("Manuscript/Source.md"),
        "see [[Trash/Target]]\n",
    )
    .unwrap();
    p.reconcile().unwrap();
    fs::remove_file(&file).unwrap();
    fs::create_dir(&file).unwrap();
    let (tree, files) = (p.binder_get(), disk(p.root()));
    assert!(p.item_put_back(&target.id).is_err());
    assert_refused_and_rolled_back(&p, &tree, &files);
}

#[test]
fn a_failed_disk_rename_drops_its_journal_and_leaves_the_tree() {
    let (_dir, mut p, target, _file) = project_whose_binder_json_cannot_be_written();
    fs::remove_file(p.root().join("Manuscript/Target.md")).unwrap();
    let (tree, files) = (p.binder_get(), disk(p.root()));
    assert!(p.item_rename(&target.id, "Renamed").is_err());
    assert_refused_and_rolled_back(&p, &tree, &files);
}
