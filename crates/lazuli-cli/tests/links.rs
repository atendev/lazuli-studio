//! Link rewrites and crash recovery through the CLI, on a copy of `fixtures/links/novel`.

use assert_cmd::Command;
use lazuli_core::journal::JOURNAL_FILE;
use lazuli_core::links::{find_links, LinkIndex, Resolution};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

fn lazuli() -> Command {
    Command::cargo_bin("lazuli").unwrap()
}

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
    // Let the first command build the index and ids.
    lazuli().arg("reconcile").arg(&root).assert().success();
    (dir, root)
}

/// Every Document: its id and Project-relative path, from `lazuli tree --json`.
fn documents(root: &Path) -> Vec<(String, String)> {
    fn walk(prefix: &str, nodes: &serde_json::Value, out: &mut Vec<(String, String)>) {
        for node in nodes.as_array().unwrap() {
            let path = format!("{prefix}/{}", node["name"].as_str().unwrap());
            match node.get("children") {
                Some(children) => walk(&path, children, out),
                None if path.ends_with(".md") => {
                    out.push((node["id"].as_str().unwrap().to_string(), path))
                }
                None => {}
            }
        }
    }
    let out = lazuli()
        .args(["tree", "--json"])
        .arg(root)
        .assert()
        .success()
        .get_output()
        .clone();
    let tree: serde_json::Value = serde_json::from_slice(&out.stdout).unwrap();
    let mut docs = Vec::new();
    walk("Manuscript", &tree["manuscript"], &mut docs);
    walk("Research", &tree["research"], &mut docs);
    walk("Trash", &tree["trash"], &mut docs);
    docs
}

/// For each Document id, the Document each of its links resolves to, in link order.
fn resolutions(root: &Path) -> BTreeMap<String, Vec<Option<String>>> {
    let docs = documents(root);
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

fn snapshot(root: &Path) -> Vec<(String, Vec<u8>)> {
    let mut all: Vec<_> = documents(root)
        .into_iter()
        .map(|(_, path)| (path.clone(), fs::read(root.join(path)).unwrap()))
        .collect();
    all.sort();
    all
}

fn journal(root: &Path) -> PathBuf {
    root.join(".lazuli").join(JOURNAL_FILE)
}

/// The Done test.
#[test]
fn renaming_chapter_1_in_twenty_documents_keeps_every_link_and_a_rerun_changes_nothing() {
    let (_dir, root) = novel();
    assert_eq!(documents(&root).len(), 20);
    let before = resolutions(&root);

    lazuli()
        .args(["rename"])
        .arg(&root)
        .args(["Manuscript/Chapter 1", "Opening"])
        .assert()
        .success();

    assert!(root.join("Manuscript/Opening.md").is_file());
    assert!(!journal(&root).exists());
    assert_eq!(resolutions(&root), before);

    let after = snapshot(&root);
    let out = lazuli().arg("reconcile").arg(&root).assert().success();
    let stderr = String::from_utf8_lossy(&out.get_output().stderr).into_owned();
    assert!(!stderr.contains("interrupted"), "{stderr}");
    assert_eq!(snapshot(&root), after);
    assert_eq!(resolutions(&root), before);
}

#[cfg(debug_assertions)]
#[test]
fn a_crash_after_the_disk_rename_is_finished_on_the_next_open_and_no_link_is_rewritten_twice() {
    let (_dir, root) = novel();
    let before = resolutions(&root);
    let old_text = fs::read_to_string(root.join("Manuscript/Chapter 2.md")).unwrap();

    lazuli()
        .env("LAZULI_TEST_CRASH_AFTER_RENAME", "1")
        .arg("rename")
        .arg(&root)
        .args(["Manuscript/Chapter 1", "Opening"])
        .assert()
        .code(86);

    // Between steps 3 and 4: renamed on disk, journal left, links not yet rewritten.
    assert!(root.join("Manuscript/Opening.md").is_file());
    assert!(journal(&root).exists());
    assert_eq!(
        fs::read_to_string(root.join("Manuscript/Chapter 2.md")).unwrap(),
        old_text
    );

    let out = lazuli().arg("reconcile").arg(&root).assert().success();
    let stderr = String::from_utf8_lossy(&out.get_output().stderr).into_owned();
    assert!(
        stderr.contains("finished an interrupted rename"),
        "{stderr}"
    );
    assert!(!journal(&root).exists());
    assert_eq!(resolutions(&root), before);
    assert_ne!(
        fs::read_to_string(root.join("Manuscript/Chapter 2.md")).unwrap(),
        old_text
    );

    // A second recovery changes nothing.
    let after = snapshot(&root);
    let out = lazuli().arg("reconcile").arg(&root).assert().success();
    assert!(!String::from_utf8_lossy(&out.get_output().stderr).contains("interrupted"));
    assert_eq!(snapshot(&root), after);
}

/// Every Markdown file's bytes read straight from disk, without opening the Project (opening recovers).
fn raw_snapshot(dir: &Path, base: &Path, out: &mut Vec<(String, Vec<u8>)>) {
    let mut entries: Vec<_> = fs::read_dir(dir).unwrap().flatten().collect();
    entries.sort_by_key(|e| e.file_name());
    for entry in entries {
        let path = entry.path();
        if entry.file_name() == ".lazuli" {
            continue;
        }
        if path.is_dir() {
            raw_snapshot(&path, base, out);
        } else if path.extension().is_some_and(|e| e == "md") {
            let rel = path
                .strip_prefix(base)
                .unwrap()
                .to_string_lossy()
                .replace('\\', "/");
            out.push((rel, fs::read(&path).unwrap()));
        }
    }
}

/// A crash in the middle of step 4: some Documents rewritten, the journal still lists all of them.
#[cfg(debug_assertions)]
#[test]
fn a_crash_in_the_middle_of_the_rewrites_finishes_the_rest_and_never_rewrites_twice() {
    let (_dir, root) = novel();
    let before = resolutions(&root);

    lazuli()
        .env("LAZULI_TEST_CRASH_AFTER_REWRITES", "3")
        .arg("rename")
        .arg(&root)
        .args(["Manuscript/Chapter 1", "Opening"])
        .assert()
        .code(87);
    assert!(journal(&root).exists());
    let mut crashed = Vec::new();
    raw_snapshot(&root, &root, &mut crashed);

    let out = lazuli().arg("reconcile").arg(&root).assert().success();
    let stderr = String::from_utf8_lossy(&out.get_output().stderr).into_owned();
    assert!(
        stderr.contains("finished an interrupted rename"),
        "{stderr}"
    );
    assert!(!journal(&root).exists());
    assert_eq!(resolutions(&root), before);

    // Recovery changes only the Documents the crash left alone; the three rewritten before it keep
    // their bytes. (The hash skip in `rewrite_one` is a second guard: a re-rewrite would find no stale link.)
    let mut recovered = Vec::new();
    raw_snapshot(&root, &root, &mut recovered);
    assert_eq!(crashed.len(), recovered.len());
    let changed = crashed
        .iter()
        .zip(&recovered)
        .filter(|(a, b)| a.1 != b.1)
        .count();
    let total: usize = stderr
        .split("rewrote links in ")
        .nth(1)
        .and_then(|rest| rest.split_whitespace().next())
        .and_then(|n| n.parse().ok())
        .expect("the recovery names how many Documents it rewrote");
    assert_eq!(changed, total);
    assert!(total > 0);

    let out = lazuli().arg("reconcile").arg(&root).assert().success();
    assert!(!String::from_utf8_lossy(&out.get_output().stderr).contains("interrupted"));
    assert_eq!(snapshot(&root), recovered);
}
