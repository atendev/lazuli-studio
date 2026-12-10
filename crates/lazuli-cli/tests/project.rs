use assert_cmd::Command;
use serde_json::Value;
use std::fs;

fn lazuli() -> Command {
    Command::cargo_bin("lazuli").unwrap()
}

fn stdout_json(out: &std::process::Output) -> Value {
    serde_json::from_slice(&out.stdout).unwrap()
}

fn stderr_json(out: &std::process::Output) -> Value {
    serde_json::from_slice(&out.stderr).unwrap()
}

#[test]
fn new_prints_the_project_as_json() {
    let dir = tempfile::tempdir().unwrap();
    let out = lazuli()
        .args(["new", "--json"])
        .arg(dir.path())
        .arg("My Novel")
        .assert()
        .success()
        .get_output()
        .clone();
    let view = stdout_json(&out);
    let root = fs::canonicalize(dir.path().join("My Novel")).unwrap();
    assert_eq!(view["name"], "My Novel");
    assert_eq!(view["format"], 1);
    assert_eq!(view["path"], root.to_string_lossy().as_ref());
    assert_eq!(view["tree"]["manuscript"], serde_json::json!([]));
    assert!(root.join(".lazuli/project.json").is_file());
    assert!(root.join("Manuscript").is_dir());
}

#[test]
fn new_makes_a_missing_parent_folder() {
    let dir = tempfile::tempdir().unwrap();
    let parent = dir.path().join("x/y");
    lazuli()
        .arg("new")
        .arg(&parent)
        .arg("My Novel")
        .assert()
        .success();
    assert!(parent.join("My Novel/.lazuli/project.json").is_file());
}

#[test]
fn new_without_json_says_where_it_made_the_project() {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("My Novel")
        .assert()
        .success()
        .stdout(predicates::str::starts_with("Created "));
}

fn fails_with(args: &[&str], code: i32, kind: &str) {
    let out = lazuli()
        .args(args)
        .arg("--json")
        .assert()
        .code(code)
        .get_output()
        .clone();
    assert!(out.stdout.is_empty(), "no stdout on failure");
    assert_eq!(stderr_json(&out)["kind"], kind);
}

#[test]
fn each_error_kind_exits_with_its_own_code() {
    let dir = tempfile::tempdir().unwrap();
    let p = dir.path().to_str().unwrap();
    let damaged = dir.path().join("damaged");
    let newer = dir.path().join("newer");
    for target in [&damaged, &newer] {
        lazuli()
            .arg("new")
            .arg(dir.path())
            .arg(target.file_name().unwrap())
            .assert()
            .success();
    }
    fs::write(damaged.join(".lazuli/project.json"), "{ nope").unwrap();
    fs::write(newer.join(".lazuli/project.json"), "{\"format\": 9}").unwrap();
    let plain = dir.path().join("plain");
    fs::create_dir(&plain).unwrap();
    let file = dir.path().join("a-file");
    fs::write(&file, "x").unwrap();

    fails_with(&["tree", plain.to_str().unwrap()], 2, "NotAProject");
    fails_with(&["tree", newer.to_str().unwrap()], 3, "FormatTooNew");
    fails_with(&["tree", damaged.to_str().unwrap()], 4, "Damaged");
    fails_with(&["new", p, "bad/name"], 5, "NameBlocked");
    fails_with(&["new", p, "plain"], 6, "NameTaken");
    fails_with(
        &["tree", dir.path().join("nope").to_str().unwrap()],
        7,
        "NotFound",
    );
    fails_with(&["new", file.to_str().unwrap(), "x"], 9, "Io");
}

#[test]
fn plain_errors_go_to_stderr_as_text() {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("tree")
        .arg(dir.path())
        .assert()
        .code(2)
        .stdout("")
        .stderr(predicates::str::contains("not a Lazuli Project"));
}

#[test]
fn tree_prints_the_binder_of_an_existing_project() {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("My Novel")
        .assert()
        .success();
    let out = lazuli()
        .args(["tree", "--json"])
        .arg(dir.path().join("My Novel"))
        .assert()
        .success()
        .get_output()
        .clone();
    let tree = stdout_json(&out);
    assert_eq!(tree["trash"], serde_json::json!([]));
    assert_eq!(tree["missing"], serde_json::json!([]));
}

#[test]
fn creating_then_opening_twice_in_one_process_reports_already_open() {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("My Novel")
        .assert()
        .success();
    let path = dir.path().join("My Novel");
    let registry = lazuli_core::project::Registry::default();
    let first = registry.open(&path).unwrap();
    assert!(matches!(
        first,
        lazuli_core::project::OpenOutcome::Opened(_)
    ));
    assert!(matches!(
        registry.open(&path).unwrap(),
        lazuli_core::project::OpenOutcome::AlreadyOpen { .. }
    ));
}

#[test]
fn a_blocked_name_makes_no_parent_folder() {
    let dir = tempfile::tempdir().unwrap();
    let parent = dir.path().join("fresh");
    lazuli().arg("new").arg(&parent).arg("a/b").assert().code(5);
    assert!(!parent.exists());
}
