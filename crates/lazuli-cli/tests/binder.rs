use assert_cmd::Command;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

fn lazuli() -> Command {
    Command::cargo_bin("lazuli").unwrap()
}

fn run(args: &[&str], project: &Path) -> std::process::Output {
    lazuli()
        .args(args)
        .arg("--json")
        .arg(project)
        .assert()
        .success()
        .get_output()
        .clone()
}

fn json(out: &std::process::Output) -> Value {
    serde_json::from_slice(&out.stdout).unwrap()
}

fn made_project() -> (tempfile::TempDir, PathBuf) {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("Novel")
        .assert()
        .success();
    let path = dir.path().join("Novel");
    (dir, path)
}

fn p(project: &Path) -> &str {
    project.to_str().unwrap()
}

fn tree_text(project: &Path) -> String {
    let out = lazuli()
        .arg("tree")
        .arg(project)
        .assert()
        .success()
        .get_output()
        .clone();
    String::from_utf8(out.stdout).unwrap()
}

/// The section folders as the tree command would print them, read from disk.
fn disk_text(project: &Path) -> String {
    fn walk(dir: &Path, depth: usize, out: &mut String) {
        let mut entries: Vec<_> = fs::read_dir(dir).unwrap().flatten().collect();
        entries.sort_by_key(|e| e.file_name());
        for e in entries {
            let name = e.file_name().to_string_lossy().into_owned();
            let pad = "  ".repeat(depth);
            if e.file_type().unwrap().is_dir() {
                out.push_str(&format!("{pad}{name}/\n"));
                walk(&e.path(), depth + 1, out);
            } else {
                out.push_str(&format!("{pad}{name}\n"));
            }
        }
    }
    let mut out = String::new();
    for section in ["Manuscript", "Research", "Trash"] {
        out.push_str(section);
        out.push('\n');
        walk(&project.join(section), 1, &mut out);
    }
    out
}

fn fails_with(args: &[&str], code: i32, kind: &str) {
    let out = lazuli()
        .args(args)
        .arg("--json")
        .assert()
        .code(code)
        .get_output()
        .clone();
    let err: Value = serde_json::from_slice(&out.stderr).unwrap();
    assert_eq!(err["kind"], kind);
}

#[test]
fn done_test_scenario_matches_the_snapshot_and_the_disk() {
    let (dir, project) = made_project();
    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    let proj = p(&project);

    // A Folder and two Documents.
    let part = json(
        &lazuli()
            .args(["add", "--json", proj, "Manuscript", "Part 1", "--folder"])
            .assert()
            .success()
            .get_output()
            .clone(),
    );
    assert_eq!(part["path"], "Manuscript/Part 1");
    lazuli()
        .args(["add", proj, "Manuscript/Part 1", "Chapter 1"])
        .assert()
        .success();
    let two = json(
        &lazuli()
            .args(["add", "--json", proj, "Manuscript/Part 1", "Chapter 2"])
            .assert()
            .success()
            .get_output()
            .clone(),
    );
    assert_eq!(two["path"], "Manuscript/Part 1/Chapter 2.md");
    assert_eq!(two["id"].as_str().unwrap().len(), 26);
    assert!(project.join("Manuscript/Part 1/Chapter 2.md").is_file());
    assert!(part["id"].is_string());

    // Reorder one.
    lazuli()
        .args([
            "move",
            proj,
            "Manuscript/Part 1/Chapter 2.md",
            "Manuscript/Part 1",
            "--index",
            "0",
        ])
        .assert()
        .success();

    // Trash it and put it back.
    lazuli()
        .args(["trash", proj, "Manuscript/Part 1/Chapter 2.md"])
        .assert()
        .success();
    assert!(project.join("Trash/Chapter 2.md").is_file());
    lazuli()
        .args(["put-back", proj, "Trash/Chapter 2.md"])
        .assert()
        .success();

    // Rename accepted; trash another and empty the Trash.
    lazuli()
        .args(["rename", proj, "Manuscript/Part 1/Chapter 1.md", "Opening"])
        .assert()
        .success();
    lazuli()
        .args(["add", proj, "Research", "Scratch"])
        .assert()
        .success();
    lazuli()
        .args(["trash", proj, "Research/Scratch.md"])
        .assert()
        .success();
    let before = tree_text(&project);
    assert!(before.contains("Scratch.md"));
    let emptied = json(
        &lazuli()
            .args(["empty-trash", "--json", "--trash-dir"])
            .arg(&bin)
            .arg(&project)
            .assert()
            .success()
            .get_output()
            .clone(),
    );
    assert_eq!(emptied["emptied"], 1);
    assert_eq!(fs::read_dir(&bin).unwrap().count(), 1);

    let tree = tree_text(&project);
    assert_eq!(tree, disk_text(&project));
    insta::assert_snapshot!(tree);
}

#[test]
fn remove_takes_one_trash_item_and_refuses_a_live_one() {
    let (dir, project) = made_project();
    let proj = p(&project);
    let bin = dir.path().join("bin");
    fs::create_dir(&bin).unwrap();
    for name in ["A", "B"] {
        lazuli()
            .args(["add", proj, "Manuscript", name])
            .assert()
            .success();
    }
    fails_with(&["remove", proj, "Manuscript/A.md"], 7, "NotFound");
    for name in ["A", "B"] {
        lazuli()
            .args(["trash", proj, &format!("Manuscript/{name}.md")])
            .assert()
            .success();
    }
    let removed = json(
        &lazuli()
            .args(["remove", "--json", "--trash-dir"])
            .arg(&bin)
            .arg(proj)
            .arg("Trash/A.md")
            .assert()
            .success()
            .get_output()
            .clone(),
    );
    assert!(removed["removed"].is_string());
    assert!(!project.join("Trash/A.md").exists());
    assert!(project.join("Trash/B.md").is_file());
    assert_eq!(fs::read_dir(&bin).unwrap().count(), 1);
    let tree = tree_text(&project);
    assert!(tree.contains("B.md") && !tree.contains("A.md"), "{tree}");
}

#[test]
fn tree_json_has_ids_and_the_typed_shape() {
    let (_dir, project) = made_project();
    lazuli()
        .args(["add", p(&project), "Manuscript", "A"])
        .assert()
        .success();
    let tree = json(&run(&["tree"], &project));
    assert_eq!(tree["manuscript"][0]["name"], "A.md");
    assert_eq!(tree["manuscript"][0]["id"].as_str().unwrap().len(), 26);
}

#[test]
fn items_can_be_named_by_id() {
    let (_dir, project) = made_project();
    let made = json(
        &lazuli()
            .args(["add", "--json", p(&project), "Manuscript", "A"])
            .assert()
            .success()
            .get_output()
            .clone(),
    );
    let id = format!("id:{}", made["id"].as_str().unwrap());
    lazuli()
        .args(["rename", p(&project), &id, "B"])
        .assert()
        .success();
    assert!(project.join("Manuscript/B.md").is_file());
}

#[test]
fn failures_carry_their_exit_codes_and_change_nothing() {
    let (_dir, project) = made_project();
    let proj = p(&project);
    lazuli()
        .args(["add", proj, "Manuscript", "Ok"])
        .assert()
        .success();
    lazuli()
        .args(["add", proj, "Manuscript", "Folder", "--folder"])
        .assert()
        .success();
    let before = disk_text(&project);
    fails_with(&["add", proj, "Manuscript", "bad/name"], 5, "NameBlocked");
    fails_with(&["add", proj, "Manuscript", "ok"], 6, "NameTaken");
    fails_with(&["add", proj, "Manuscript/Nowhere", "X"], 7, "NotFound");
    fails_with(&["trash", proj, "Manuscript/Nope.md"], 7, "NotFound");
    fails_with(&["put-back", proj, "Manuscript/Ok.md"], 7, "NotFound");
    fails_with(
        &["rename", proj, "Manuscript/Folder", "ok.md"],
        6,
        "NameTaken",
    );
    fails_with(
        &["move", proj, "Manuscript/Folder", "Manuscript/Folder"],
        7,
        "NotFound",
    );
    assert_eq!(disk_text(&project), before);
}

#[test]
fn a_usage_mistake_exits_one() {
    lazuli().args(["add"]).assert().code(1);
}
