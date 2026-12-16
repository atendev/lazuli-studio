//! Rename, move and Trash with link rewrites and the rename journal, on a copy of `fixtures/links/novel`
//! (20 Documents). The invariant: every link resolves to the same Document, keyed by Item id, before and
//! after.

use lazuli_core::binder::Node;
use lazuli_core::journal::JOURNAL_FILE;
use lazuli_core::links::{find_links, LinkIndex, Resolution};
use lazuli_core::project::{OpenOutcome, Project, Registry};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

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

fn novel() -> (tempfile::TempDir, PathBuf) {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().join("Novel");
    let fixture = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/links/novel");
    copy_dir(&fixture, &root);
    (dir, root)
}

fn open(registry: &Registry, root: &Path) -> Project {
    match registry.open(root).unwrap() {
        OpenOutcome::Opened(p) => *p,
        OpenOutcome::AlreadyOpen { .. } => panic!("already open"),
    }
}

fn collect(prefix: &str, nodes: &[Node], out: &mut Vec<(String, String)>) {
    for node in nodes {
        let path = format!("{prefix}/{}", node.name);
        match &node.children {
            Some(children) => collect(&path, children, out),
            None if node.is_document() => out.push((node.id.clone(), path)),
            None => {}
        }
    }
}

/// Every Document: its id and Project-relative path.
fn documents(project: &Project) -> Vec<(String, String)> {
    let binder = project.binder_get();
    let mut out = Vec::new();
    collect("Manuscript", &binder.manuscript, &mut out);
    collect("Research", &binder.research, &mut out);
    collect("Trash", &binder.trash, &mut out);
    out
}

/// For each Document id, the Document id each of its links resolves to, in link order.
fn resolutions(root: &Path, project: &Project) -> BTreeMap<String, Vec<Option<String>>> {
    let docs = documents(project);
    let index = LinkIndex::new(&docs.iter().map(|(_, p)| p.clone()).collect::<Vec<_>>());
    docs.iter()
        .map(|(id, path)| {
            let text = fs::read_to_string(root.join(path)).unwrap();
            let links = find_links(&text)
                .iter()
                .map(|hit| match index.resolve(&hit.target) {
                    Resolution::Missing => None,
                    Resolution::Found { doc, .. } => Some(docs[doc].0.clone()),
                })
                .collect();
            (id.clone(), links)
        })
        .collect()
}

/// Every Document's bytes by id.
fn texts(root: &Path, project: &Project) -> BTreeMap<String, Vec<u8>> {
    documents(project)
        .into_iter()
        .map(|(id, path)| (id, fs::read(root.join(path)).unwrap()))
        .collect()
}

fn id_of(project: &Project, path: &str) -> String {
    documents(project)
        .into_iter()
        .find(|(_, p)| p == path)
        .unwrap_or_else(|| panic!("no Document at {path}"))
        .0
}

fn journal_exists(root: &Path) -> bool {
    root.join(".lazuli").join(JOURNAL_FILE).exists()
}

#[test]
fn the_fixture_has_twenty_documents() {
    let (_dir, root) = novel();
    let project = open(&Registry::default(), &root);
    assert_eq!(documents(&project).len(), 20);
}

#[test]
fn renaming_chapter_1_keeps_every_link_pointing_at_the_same_document() {
    let (_dir, root) = novel();
    let registry = Registry::default();
    let mut project = open(&registry, &root);
    let before = resolutions(&root, &project);
    let before_text = texts(&root, &project);
    let chapter = id_of(&project, "Manuscript/Chapter 1.md");
    assert!(before
        .values()
        .flatten()
        .any(|r| r.as_deref() == Some(&chapter)));

    project.item_rename(&chapter, "Opening").unwrap();

    assert_eq!(resolutions(&root, &project), before);
    assert!(root.join("Manuscript/Opening.md").is_file());
    assert!(!journal_exists(&root));
    let report = project.link_report();
    assert!(report.rewritten > 0);
    assert!(report.failed.is_empty());

    // A Document with no link to Chapter 1 is byte-identical.
    let after_text = texts(&root, &project);
    let untouched = id_of(&project, "Research/Places/Paris Cafés.md");
    assert_eq!(before_text[&untouched], after_text[&untouched]);
    let changed = after_text
        .iter()
        .filter(|(id, bytes)| before_text[*id] != **bytes)
        .count();
    assert_eq!(changed, report.rewritten);

    // A second pass changes nothing: reopen, and recovery has nothing to do.
    drop(project);
    let settled = texts(&root, &open(&registry, &root));
    assert_eq!(settled, after_text);
    let project = open(&registry, &root);
    assert!(!project.link_report().recovered);
    assert_eq!(project.link_report().rewritten, 0);
}

#[test]
fn renaming_a_folder_rewrites_links_that_name_its_path() {
    let (_dir, root) = novel();
    let mut project = open(&Registry::default(), &root);
    let before = resolutions(&root, &project);
    let folder = project
        .resolve_item("Manuscript/Part 1")
        .expect("Part 1 exists");
    project.item_rename(&folder, "Act One").unwrap();
    assert_eq!(resolutions(&root, &project), before);
    assert!(root.join("Manuscript/Act One/Scene A.md").is_file());
    let scene_b = fs::read_to_string(root.join("Manuscript/Act One/Scene A.md")).unwrap();
    assert!(!scene_b.contains("Part 1/"), "{scene_b}");
    assert!(!journal_exists(&root));
}

#[test]
fn a_move_keeps_every_link_pointing_at_the_same_document() {
    let (_dir, root) = novel();
    let mut project = open(&Registry::default(), &root);
    let before = resolutions(&root, &project);
    let scene = id_of(&project, "Manuscript/Part 1/Scene B.md");
    let part_3 = project.resolve_parent("Manuscript/Part 3").unwrap();
    project.item_move(&scene, &part_3, None).unwrap();
    assert_eq!(resolutions(&root, &project), before);
    assert!(root.join("Manuscript/Part 3/Scene B.md").is_file());
    assert!(!journal_exists(&root));
}

#[test]
fn two_trash_clashes_keep_every_link_pointing_at_the_same_document() {
    let (_dir, root) = novel();
    let mut project = open(&Registry::default(), &root);
    let before = resolutions(&root, &project);
    let first = id_of(&project, "Manuscript/Part 1/Scene A.md");
    let second = id_of(&project, "Manuscript/Part 2/Scene A.md");
    project.item_trash(&first).unwrap();
    assert_eq!(resolutions(&root, &project), before);
    project.item_trash(&second).unwrap();
    assert_eq!(resolutions(&root, &project), before);
    assert!(root.join("Trash/Scene A.md").is_file());
    assert!(root.join("Trash/Scene A 2.md").is_file());
    // And back out again.
    project.item_put_back(&second).unwrap();
    assert_eq!(resolutions(&root, &project), before);
    assert!(!journal_exists(&root));
}

#[cfg(unix)]
#[test]
fn a_document_that_fails_to_rewrite_stays_in_the_journal_and_the_rest_finish() {
    use std::os::unix::fs::PermissionsExt;
    let (_dir, root) = novel();
    let registry = Registry::default();
    let mut project = open(&registry, &root);
    let before = resolutions(&root, &project);
    let sources = root.join("Research/Sources");
    let chapter = id_of(&project, "Manuscript/Chapter 1.md");

    fs::set_permissions(&sources, fs::Permissions::from_mode(0o555)).unwrap();
    // A read-only directory refuses the temp file an atomic write needs. Skip when that is not so (root).
    if fs::File::create(sources.join(".probe")).is_ok() {
        fs::remove_file(sources.join(".probe")).unwrap();
        fs::set_permissions(&sources, fs::Permissions::from_mode(0o755)).unwrap();
        eprintln!("skipped: a read-only directory is still writable here (running as root)");
        return;
    }
    let result = project.item_rename(&chapter, "Opening");
    let failed: Vec<String> = project
        .link_report()
        .failed
        .iter()
        .map(|f| f.path.clone())
        .collect();
    let rewritten = project.link_report().rewritten;
    fs::set_permissions(&sources, fs::Permissions::from_mode(0o755)).unwrap();
    result.unwrap();

    assert!(!failed.is_empty());
    assert!(
        failed.iter().all(|p| p.starts_with("Research/Sources/")),
        "{failed:?}"
    );
    assert!(rewritten > 0, "the rest finished");
    assert!(journal_exists(&root), "failures stay in the journal");

    // Reopening finishes them, once.
    drop(project);
    let project = open(&registry, &root);
    assert!(project.link_report().recovered);
    assert_eq!(project.link_report().rewritten, failed.len());
    assert!(project.link_report().failed.is_empty());
    assert!(!journal_exists(&root));
    assert_eq!(resolutions(&root, &project), before);
}

#[test]
fn the_rewrite_probe_sees_the_stages_of_a_rename_in_order() {
    use lazuli_core::journal::RewriteStage;
    use std::sync::{Arc, Mutex};

    let (_dir, root) = novel();
    let registry = Registry::default();
    let mut project = open(&registry, &root);
    let seen = Arc::new(Mutex::new(Vec::new()));
    let sink = Arc::clone(&seen);
    project.set_rewrite_probe(move |stage| sink.lock().unwrap().push(stage));

    let id = id_of(&project, "Manuscript/Chapter 1.md");
    project.item_rename(&id, "Opening").unwrap();

    let seen = seen.lock().unwrap();
    let rewritten = project.link_report().rewritten;
    assert!(rewritten > 0);
    assert_eq!(seen.first(), Some(&RewriteStage::AfterRename));
    let counts: Vec<_> = (1..=rewritten).map(RewriteStage::AfterRewrites).collect();
    assert_eq!(seen[1..], counts[..]);
}
