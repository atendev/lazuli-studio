//! `lazuli watch` in one process, edits from another. Watcher timing differs per OS, so the tests wait
//! for settled output with generous timeouts.

use assert_cmd::Command;
use serde_json::Value;
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Stdio};
use std::sync::mpsc::{channel, Receiver};
use std::time::{Duration, Instant};

const WAIT: Duration = Duration::from_secs(30);

fn lazuli() -> Command {
    Command::cargo_bin("lazuli").unwrap()
}

fn project() -> (tempfile::TempDir, PathBuf, PathBuf) {
    let dir = tempfile::tempdir().unwrap();
    lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("Novel")
        .assert()
        .success();
    let project = dir.path().join("Novel");
    lazuli()
        .arg("add")
        .arg(&project)
        .args(["Manuscript", "Chapter"])
        .assert()
        .success();
    let file = project.join("Manuscript/Chapter.md");
    fs::write(&file, "one\n").unwrap();
    // The first reconcile records the file's hash, as a window would when it opens the Project.
    lazuli().arg("reconcile").arg(&project).assert().success();
    (dir, project, file)
}

struct Watching {
    child: Child,
    lines: Receiver<String>,
    seen: Vec<Value>,
}

impl Drop for Watching {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn start(project: &Path, extra: &[&str]) -> Watching {
    let program = lazuli().get_program().to_owned();
    let mut child = std::process::Command::new(program)
        .arg("watch")
        .arg(project)
        .args(extra)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let stderr = child.stderr.take().unwrap();
    let mut ready = BufReader::new(stderr);
    let mut line = String::new();
    ready.read_line(&mut line).unwrap();
    assert!(line.contains("watching"), "{line}");
    // Keep draining stderr so the child never blocks on it.
    std::thread::spawn(move || for _ in ready.lines() {});
    let (tx, lines) = channel();
    let stdout = child.stdout.take().unwrap();
    std::thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            let _ = tx.send(line);
        }
    });
    std::thread::sleep(Duration::from_millis(500));
    Watching {
        child,
        lines,
        seen: Vec::new(),
    }
}

impl Watching {
    fn drain(&mut self) {
        while let Ok(line) = self.lines.try_recv() {
            self.seen
                .push(serde_json::from_str(&line).unwrap_or_else(|_| panic!("not JSON: {line}")));
        }
    }

    fn wait_for(&mut self, what: &str, test: impl Fn(&Value) -> bool) {
        let start = Instant::now();
        while start.elapsed() < WAIT {
            self.drain();
            if self.seen.iter().any(&test) {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        panic!("timed out waiting for {what}; saw {:?}", self.seen);
    }

    fn quiet(&mut self) {
        std::thread::sleep(Duration::from_millis(1500));
        self.drain();
    }
}

fn names(value: &Value, key: &str) -> Vec<String> {
    value[key]
        .as_array()
        .map(|list| {
            list.iter()
                .map(|c| {
                    c["path"]
                        .as_str()
                        .or(c["to"].as_str())
                        .unwrap_or("")
                        .replace('\\', "/")
                })
                .collect()
        })
        .unwrap_or_default()
}

#[test]
fn prints_json_lines_for_an_edit_a_rename_and_a_delete() {
    let (_dir, project, file) = project();
    let mut watching = start(&project, &[]);

    fs::write(&file, "one\nedited elsewhere\n").unwrap();
    watching.wait_for("the edit", |v| {
        v["event"] == "outside_change" && names(v, "edited") == ["Manuscript/Chapter.md"]
    });

    let renamed = project.join("Manuscript/Renamed.md");
    fs::rename(&file, &renamed).unwrap();
    watching.wait_for("the rename", |v| {
        v["event"] == "outside_change" && names(v, "renamed") == ["Manuscript/Renamed.md"]
    });

    fs::remove_file(&renamed).unwrap();
    watching.wait_for("the delete", |v| {
        v["event"] == "outside_change" && names(v, "missing") == ["Manuscript/Renamed.md"]
    });
}

#[test]
fn prints_nothing_for_a_save_of_its_own() {
    let (_dir, project, _file) = project();
    let mut watching = start(&project, &[]);

    lazuli()
        .arg("save")
        .arg(&project)
        .arg("Manuscript/Chapter.md")
        .write_stdin("one\nsaved by lazuli\n")
        .assert()
        .success();
    watching.quiet();
    assert!(watching.seen.is_empty(), "{:?}", watching.seen);
}

#[test]
fn an_open_document_gets_document_changed_and_document_missing() {
    let (_dir, project, file) = project();
    let mut watching = start(&project, &["--document", "Manuscript/Chapter.md"]);

    fs::write(&file, "one\nedited elsewhere\n").unwrap();
    watching.wait_for("document_changed", |v| {
        v["event"] == "document_changed" && v["text"] == "one\nedited elsewhere\n"
    });
    fs::remove_file(&file).unwrap();
    watching.wait_for("document_missing", |v| v["event"] == "document_missing");
}

#[test]
fn a_project_that_does_not_open_is_an_error() {
    let dir = tempfile::tempdir().unwrap();
    lazuli().arg("watch").arg(dir.path()).assert().failure();
}

#[test]
fn a_plain_write_to_project_json_is_reported_once_with_unknown_keys_kept() {
    let (_dir, project, _file) = project();
    let mut watching = start(&project, &[]);
    let path = project.join(".lazuli/project.json");

    let mut json: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    json["labels"] = serde_json::json!([{ "name": "Scene", "color": "blue" }]);
    json["statuses"] = serde_json::json!([{ "name": "Draft" }]);
    json["targets"] = serde_json::json!({ "words": 80000 });
    fs::write(&path, serde_json::to_string_pretty(&json).unwrap()).unwrap();

    watching.wait_for("project_changed", |v| {
        v["event"] == "project_changed"
            && v["labels"][0]["name"] == "Scene"
            && v["statuses"][0]["name"] == "Draft"
    });
    watching.quiet();
    let reports = watching
        .seen
        .iter()
        .filter(|v| v["event"] == "project_changed")
        .count();
    assert_eq!(reports, 1, "{:?}", watching.seen);
    // The watcher only reads, so what the other program wrote is still there.
    let after: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    assert_eq!(after, json);
}

#[test]
fn a_damaged_or_newer_project_json_prints_a_typed_error() {
    let (_dir, project, _file) = project();
    let mut watching = start(&project, &[]);
    let path = project.join(".lazuli/project.json");

    fs::write(&path, "{ not json").unwrap();
    watching.wait_for("the damaged error", |v| {
        v["event"] == "project_file_invalid" && v["error"]["kind"] == "Damaged"
    });
    fs::write(&path, r#"{ "format": 99, "labels": [], "statuses": [] }"#).unwrap();
    watching.wait_for("the too-new error", |v| {
        v["event"] == "project_file_invalid" && v["error"]["kind"] == "FormatTooNew"
    });
    assert!(
        watching
            .seen
            .iter()
            .all(|v| v["event"] != "project_changed"),
        "{:?}",
        watching.seen
    );
}
