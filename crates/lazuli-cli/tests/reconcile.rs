use assert_cmd::Command;
use serde_json::Value;
use std::fs;
use std::path::Path;

fn lazuli() -> Command {
    Command::cargo_bin("lazuli").unwrap()
}

fn json(args: &[&str], project: &Path) -> Value {
    let out = lazuli()
        .args(args)
        .arg("--json")
        .arg(project)
        .assert()
        .success()
        .get_output()
        .clone();
    serde_json::from_slice(&out.stdout).unwrap()
}

fn text(args: &[&str], project: &Path) -> String {
    let out = lazuli()
        .args(args)
        .arg(project)
        .assert()
        .success()
        .get_output()
        .clone();
    String::from_utf8(out.stdout).unwrap()
}

fn add(project: &Path, name: &str) -> Value {
    let out = lazuli()
        .args(["add", "--json"])
        .arg(project)
        .args(["Manuscript", name])
        .assert()
        .success()
        .get_output()
        .clone();
    serde_json::from_slice(&out.stdout).unwrap()
}

/// The Done test: a plain `mv` and a `sed -i` while Lazuli is closed.
#[test]
fn a_mv_and_a_sed_while_closed_are_named_in_the_report_and_the_old_id_survives() {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("Novel")
        .assert()
        .success();
    let project = dir.path().join("Novel");

    let one = add(&project, "One");
    add(&project, "Two");
    fs::write(project.join("Manuscript/One.md"), "the first chapter\n").unwrap();
    fs::write(project.join("Manuscript/Two.md"), "the second chapter\n").unwrap();
    // The first open after the writes records the text hashes.
    let settle = json(&["reconcile"], &project);
    assert_eq!(settle["edited"].as_array().unwrap().len(), 2);

    assert!(std::process::Command::new("mv")
        .current_dir(&project)
        .args(["Manuscript/One.md", "Manuscript/Uno.md"])
        .status()
        .unwrap()
        .success());
    assert!(std::process::Command::new("sed")
        .current_dir(&project)
        .args(["-i", "s/second/2nd/", "Manuscript/Two.md"])
        .status()
        .unwrap()
        .success());

    let report = json(&["reconcile"], &project);
    assert_eq!(report["renamed"][0]["id"], one["id"]);
    assert_eq!(report["renamed"][0]["from"], "Manuscript/One.md");
    assert_eq!(report["renamed"][0]["to"], "Manuscript/Uno.md");
    assert_eq!(report["edited"][0]["path"], "Manuscript/Two.md");
    assert_eq!(report["binder_changed"], true);
    assert!(report["added"].as_array().unwrap().is_empty());
    assert!(report["missing"].as_array().unwrap().is_empty());

    let tree = json(&["tree"], &project);
    let first = &tree["manuscript"][0];
    assert_eq!(first["name"], "Uno.md");
    assert_eq!(first["id"], one["id"]);
}

#[test]
fn the_text_report_names_each_change_and_a_quiet_project_says_so() {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("Novel")
        .assert()
        .success();
    let project = dir.path().join("Novel");
    assert_eq!(text(&["reconcile"], &project), "No outside changes\n");

    fs::write(project.join("Research/Notes.md"), "found\n").unwrap();
    let out = text(&["reconcile"], &project);
    assert!(out.starts_with("added    Research/Notes.md ("), "{out}");
    assert_eq!(text(&["reconcile"], &project), "No outside changes\n");
}
