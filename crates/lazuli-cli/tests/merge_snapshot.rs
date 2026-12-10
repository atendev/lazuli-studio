use assert_cmd::Command;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

fn lazuli() -> Command {
    Command::cargo_bin("lazuli").unwrap()
}

fn project_with(bytes: &[u8]) -> (tempfile::TempDir, PathBuf, PathBuf) {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("Novel")
        .assert()
        .success();
    let project = dir.path().join("Novel");
    lazuli()
        .args(["add"])
        .arg(&project)
        .args(["Manuscript", "Chapter"])
        .assert()
        .success();
    let file = project.join("Manuscript/Chapter.md");
    fs::write(&file, bytes).unwrap();
    (dir, project, file)
}

fn save_with_base_file(project: &Path, base_file: &Path, stdin: &str) -> Value {
    let out = lazuli()
        .args(["--json", "save"])
        .arg(project)
        .arg("Manuscript/Chapter")
        .arg("--base-file")
        .arg(base_file)
        .write_stdin(stdin.to_string())
        .assert()
        .success()
        .get_output()
        .clone();
    serde_json::from_slice(&out.stdout).unwrap()
}

const BASE: &str = "one\ntwo\nthree\nfour\nfive\n";

#[test]
fn save_from_a_stale_base_merges_an_edit_elsewhere() {
    let (dir, project, file) = project_with(BASE.as_bytes());
    let base_file = dir.path().join("base.txt");
    fs::write(&base_file, BASE).unwrap();
    // Outside edit near the end; the editor edits the first line.
    fs::write(&file, "one\ntwo\nthree\nfour\nFIVE\n").unwrap();
    let result = save_with_base_file(&project, &base_file, "ONE\ntwo\nthree\nfour\nfive\n");
    assert_eq!(result["result"], "Merged");
    assert_eq!(result["text"], "ONE\ntwo\nthree\nfour\nFIVE\n");
    assert_eq!(
        fs::read_to_string(&file).unwrap(),
        "ONE\ntwo\nthree\nfour\nFIVE\n"
    );
}

#[test]
fn save_from_a_stale_base_prints_merged_without_json() {
    let (dir, project, file) = project_with(BASE.as_bytes());
    let base_file = dir.path().join("base.txt");
    fs::write(&base_file, BASE).unwrap();
    fs::write(&file, "one\ntwo\nthree\nfour\nFIVE\n").unwrap();
    let out = lazuli()
        .arg("save")
        .arg(&project)
        .arg("Manuscript/Chapter")
        .arg("--base-file")
        .arg(&base_file)
        .write_stdin("ONE\ntwo\nthree\nfour\nfive\n")
        .assert()
        .success()
        .get_output()
        .clone();
    assert!(String::from_utf8_lossy(&out.stdout).starts_with("Merged "));
}

#[test]
fn save_from_a_stale_base_with_an_overlapping_edit_conflicts_and_leaves_the_disk_alone() {
    let (dir, project, file) = project_with(BASE.as_bytes());
    let base_file = dir.path().join("base.txt");
    fs::write(&base_file, BASE).unwrap();
    fs::write(&file, "one\ntwo\nTHREE\nfour\nfive\n").unwrap();
    let result = save_with_base_file(&project, &base_file, "one\ntwo\nthree!\nfour\nfive\n");
    assert_eq!(result["result"], "Conflict");
    assert_eq!(result["disk_text"], "one\ntwo\nTHREE\nfour\nfive\n");
    assert_eq!(
        fs::read_to_string(&file).unwrap(),
        "one\ntwo\nTHREE\nfour\nfive\n"
    );
}

#[test]
fn merge_command_prints_the_merged_text() {
    let dir = tempfile::tempdir().unwrap();
    let (b, m, t) = (
        dir.path().join("b"),
        dir.path().join("m"),
        dir.path().join("t"),
    );
    fs::write(&b, BASE).unwrap();
    fs::write(&m, "ONE\ntwo\nthree\nfour\nfive\n").unwrap();
    fs::write(&t, "one\ntwo\nthree\nfour\nFIVE\n").unwrap();
    let out = lazuli()
        .arg("merge")
        .args([&b, &m, &t])
        .assert()
        .success()
        .get_output()
        .clone();
    assert_eq!(
        String::from_utf8_lossy(&out.stdout),
        "ONE\ntwo\nthree\nfour\nFIVE\n"
    );
}

#[test]
fn merge_command_exits_10_on_a_conflict() {
    let dir = tempfile::tempdir().unwrap();
    let (b, m, t) = (
        dir.path().join("b"),
        dir.path().join("m"),
        dir.path().join("t"),
    );
    fs::write(&b, BASE).unwrap();
    fs::write(&m, "one\ntwo\nmine\nfour\nfive\n").unwrap();
    fs::write(&t, "one\ntwo\ntheirs\nfour\nfive\n").unwrap();
    lazuli().arg("merge").args([&b, &m, &t]).assert().code(10);
    let out = lazuli()
        .args(["--json", "merge"])
        .args([&b, &m, &t])
        .assert()
        .code(10)
        .get_output()
        .clone();
    let v: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(v["result"], "conflict");
}

#[test]
fn merge_command_json_reports_a_clean_merge() {
    let dir = tempfile::tempdir().unwrap();
    let (b, m, t) = (
        dir.path().join("b"),
        dir.path().join("m"),
        dir.path().join("t"),
    );
    fs::write(&b, BASE).unwrap();
    fs::write(&m, "ONE\ntwo\nthree\nfour\nfive\n").unwrap();
    fs::write(&t, BASE).unwrap();
    let out = lazuli()
        .args(["--json", "merge"])
        .args([&b, &m, &t])
        .assert()
        .success()
        .get_output()
        .clone();
    let v: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(v["result"], "merged");
    assert_eq!(v["text"], "ONE\ntwo\nthree\nfour\nfive\n");
}

fn snapshot_dir(project: &Path) -> PathBuf {
    let root = project.join(".lazuli/snapshots");
    let ids: Vec<_> = fs::read_dir(&root)
        .unwrap()
        .map(|e| e.unwrap().path())
        .filter(|p| p.is_dir())
        .collect();
    assert_eq!(ids.len(), 1, "one Item has snapshots");
    ids[0].clone()
}

#[test]
fn snapshot_writes_stdin_with_its_reason() {
    let (_d, project, _) = project_with(b"one\n");
    let out = lazuli()
        .args(["--json", "snapshot"])
        .arg(&project)
        .arg("Manuscript/Chapter")
        .arg("outside-conflict")
        .write_stdin("lost text\n")
        .assert()
        .success()
        .get_output()
        .clone();
    let v: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(v["where"], "project");
    let dir = snapshot_dir(&project);
    let file = dir.join(v["file"].as_str().unwrap());
    assert_eq!(fs::read_to_string(file).unwrap(), "lost text\n");
    let list: Value =
        serde_json::from_str(&fs::read_to_string(dir.join("snapshots.json")).unwrap()).unwrap();
    assert_eq!(list.as_array().unwrap().len(), 1);
    assert_eq!(list[0]["reason"], "outside-conflict");
    assert_eq!(list[0]["file"], v["file"]);
}

#[test]
fn snapshot_of_an_unknown_item_exits_7() {
    let (_d, project, _) = project_with(b"one\n");
    lazuli()
        .arg("snapshot")
        .arg(&project)
        .arg("Manuscript/Nothing")
        .arg("deleted")
        .write_stdin("x")
        .assert()
        .code(7);
}

#[test]
fn snapshot_with_an_unknown_reason_is_a_usage_error() {
    let (_d, project, _) = project_with(b"one\n");
    lazuli()
        .arg("snapshot")
        .arg(&project)
        .arg("Manuscript/Chapter")
        .arg("whatever")
        .write_stdin("x")
        .assert()
        .code(1);
}

#[cfg(unix)] // read-only folders are enforced through Unix permission bits
#[test]
fn snapshot_in_a_read_only_project_goes_to_the_rescue_dir() {
    use std::os::unix::fs::PermissionsExt;
    let (d, project, _) = project_with(b"one\n");
    let rescue = d.path().join("rescue");
    let snaps = project.join(".lazuli/snapshots");
    fs::create_dir_all(&snaps).unwrap();
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o555)).unwrap();
    let out = lazuli()
        .args(["--json", "snapshot"])
        .arg(&project)
        .arg("Manuscript/Chapter")
        .arg("close-anyway")
        .arg("--rescue-dir")
        .arg(&rescue)
        .write_stdin("kept\n")
        .assert()
        .success()
        .get_output()
        .clone();
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o755)).unwrap();
    let v: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(v["where"], "rescue");
    assert_eq!(
        fs::read_to_string(v["path"].as_str().unwrap()).unwrap(),
        "kept\n"
    );
}
