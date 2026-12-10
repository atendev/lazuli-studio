use assert_cmd::Command;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

fn lazuli() -> Command {
    Command::cargo_bin("lazuli").unwrap()
}

/// A Project with `Manuscript/Chapter.md` holding `bytes`.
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

fn cat_json(project: &Path) -> Value {
    let out = lazuli()
        .args(["--json", "cat"])
        .arg(project)
        .arg("Manuscript/Chapter")
        .assert()
        .success()
        .get_output()
        .clone();
    serde_json::from_slice(&out.stdout).unwrap()
}

fn save(project: &Path, args: &[&str], stdin: &str) -> std::process::Output {
    lazuli()
        .args(["--json", "save"])
        .arg(project)
        .arg("Manuscript/Chapter")
        .args(args)
        .write_stdin(stdin.to_string())
        .assert()
        .success()
        .get_output()
        .clone()
}

fn save_json(project: &Path, args: &[&str], stdin: &str) -> Value {
    serde_json::from_slice(&save(project, args, stdin).stdout).unwrap()
}

#[test]
fn cat_prints_lf_text_on_stdout_for_crlf_and_bom_files() {
    let (_d, project, _) = project_with(b"\xEF\xBB\xBFOne\r\nTwo\r\n");
    let out = lazuli()
        .arg("cat")
        .arg(&project)
        .arg("Manuscript/Chapter.md")
        .assert()
        .success()
        .get_output()
        .clone();
    assert_eq!(out.stdout, b"One\nTwo\n");
    let err = String::from_utf8(out.stderr).unwrap();
    assert!(err.contains("hash "), "hash goes to stderr: {err}");
}

#[test]
fn cat_json_has_text_and_hash_and_takes_an_id() {
    let (_d, project, _) = project_with(b"a\r\nb\r\n");
    let value = cat_json(&project);
    assert_eq!(value["text"], "a\nb\n");
    assert_eq!(value["hash"].as_str().unwrap().len(), 64);
    let tree = lazuli()
        .args(["--json", "add"])
        .arg(&project)
        .args(["Manuscript", "Second"])
        .assert()
        .success()
        .get_output()
        .clone();
    let id = serde_json::from_slice::<Value>(&tree.stdout).unwrap()["id"]
        .as_str()
        .unwrap()
        .to_string();
    lazuli()
        .arg("cat")
        .arg(&project)
        .arg(format!("id:{id}"))
        .assert()
        .success()
        .stdout("");
}

#[test]
fn cat_a_binary_file_exits_with_the_not_text_code() {
    let (_d, project, _) = project_with(b"caf\xE9\n");
    let out = lazuli()
        .args(["--json", "cat"])
        .arg(&project)
        .arg("Manuscript/Chapter")
        .assert()
        .code(8)
        .get_output()
        .clone();
    let err: Value = serde_json::from_slice(&out.stderr).unwrap();
    assert_eq!(err["kind"], "NotText");
}

#[test]
fn save_writes_the_edited_text_with_the_files_own_bom_and_crlf() {
    let (_d, project, file) = project_with(b"\xEF\xBB\xBFOne\r\nTwo\r\n");
    let result = save_json(&project, &[], "One\nTwo edited\n");
    assert_eq!(result["result"], "Saved");
    assert_eq!(
        fs::read(&file).unwrap(),
        b"\xEF\xBB\xBFOne\r\nTwo edited\r\n"
    );
}

#[test]
fn save_of_the_unedited_text_leaves_mixed_endings_alone() {
    let raw = b"a\r\nb\nc\r\n";
    let (_d, project, file) = project_with(raw);
    let text = cat_json(&project)["text"].as_str().unwrap().to_string();
    let result = save_json(&project, &[], &text);
    assert_eq!(result["result"], "Unchanged");
    assert_eq!(fs::read(&file).unwrap(), raw);
}

#[test]
fn save_of_an_edited_mixed_file_uses_the_most_common_ending() {
    let (_d, project, file) = project_with(b"a\r\nb\nc\r\n");
    save_json(&project, &[], "a\nB\nc\n");
    assert_eq!(fs::read(&file).unwrap(), b"a\r\nB\r\nc\r\n");
}

#[test]
fn save_with_a_stale_base_is_a_conflict_and_writes_nothing() {
    let (_d, project, file) = project_with(b"one\n");
    let stale = cat_json(&project)["hash"].as_str().unwrap().to_string();
    fs::write(&file, b"two\n").unwrap();
    let result = save_json(&project, &["--base", &stale], "mine\n");
    assert_eq!(result["result"], "Conflict");
    assert_eq!(result["disk_text"], "two\n");
    assert_eq!(fs::read(&file).unwrap(), b"two\n");
}

#[test]
fn save_with_the_current_base_hash_writes() {
    let (_d, project, file) = project_with(b"one\n");
    let hash = cat_json(&project)["hash"].as_str().unwrap().to_string();
    let result = save_json(&project, &["--base", &hash], "mine\n");
    assert_eq!(result["result"], "Saved");
    assert_eq!(fs::read(&file).unwrap(), b"mine\n");
}

#[test]
fn save_prints_a_plain_line_without_json() {
    let (_d, project, _) = project_with(b"one\n");
    let out = lazuli()
        .arg("save")
        .arg(&project)
        .arg("Manuscript/Chapter")
        .write_stdin("two\n")
        .assert()
        .success()
        .get_output()
        .clone();
    assert!(String::from_utf8(out.stdout).unwrap().starts_with("Saved "));
}

#[test]
fn save_to_a_binary_file_is_refused_and_the_file_is_untouched() {
    let (_d, project, file) = project_with(b"caf\xE9\n");
    lazuli()
        .arg("save")
        .arg(&project)
        .arg("Manuscript/Chapter")
        .write_stdin("x\n")
        .assert()
        .code(8);
    assert_eq!(fs::read(&file).unwrap(), b"caf\xE9\n");
}

#[test]
fn save_to_an_unknown_item_exits_with_the_not_found_code() {
    let (_d, project, _) = project_with(b"one\n");
    lazuli()
        .arg("save")
        .arg(&project)
        .arg("id:nope")
        .write_stdin("x\n")
        .assert()
        .code(7);
}

/// The done test: edit one line of a CRLF-with-BOM chapter and a byte diff shows only that line.
#[test]
fn editing_one_line_of_a_crlf_bom_chapter_changes_only_that_line() {
    let original =
        b"\xEF\xBB\xBF# Chapter\r\n\r\nIt was a dark night.\r\nThe rain fell.\r\nThe end.\r\n";
    let (_d, project, file) = project_with(original);
    let text = cat_json(&project)["text"].as_str().unwrap().to_string();
    let edited = text.replace("The rain fell.", "The snow fell.");
    assert_ne!(text, edited);
    let result = save_json(&project, &[], &edited);
    assert_eq!(result["result"], "Saved");
    let after = fs::read(&file).unwrap();
    assert_eq!(after.len(), original.len());
    let differing: Vec<usize> = original
        .iter()
        .zip(&after)
        .enumerate()
        .filter(|(_, (a, b))| a != b)
        .map(|(i, _)| i)
        .collect();
    let start = original
        .windows(14)
        .position(|w| w == b"The rain fell.")
        .unwrap();
    assert!(!differing.is_empty());
    assert!(differing.iter().all(|i| (start..start + 14).contains(i)));
    assert_eq!(&after[..3], b"\xEF\xBB\xBF");
    assert_eq!(
        String::from_utf8(after).unwrap().replace("\r\n", "\n"),
        format!("\u{FEFF}{edited}")
    );
}
