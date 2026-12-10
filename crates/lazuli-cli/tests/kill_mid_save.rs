//! Data safety: kill a process partway through a save, and the file is the old text or the new text.

use assert_cmd::cargo::cargo_bin;
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread::sleep;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const ROUNDS: usize = 100;
const KILLS_PER_ROUND: usize = 2;
const TEMP_PREFIX: &str = ".lazuli-write-";

/// The same 1 MiB texts the hidden `save-loop` command alternates (see `loop_text` in `main.rs`).
fn loop_text(tag: char) -> String {
    let mut text = String::new();
    let mut line = 0u32;
    while text.len() < 1 << 20 {
        line += 1;
        text.push_str(&format!("{tag} line {line:07}\n"));
    }
    text
}

fn lazuli() -> Command {
    Command::new(cargo_bin("lazuli"))
}

/// A small xorshift generator; the seed is printed on failure so a run can be repeated.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
}

/// Every file under `dir` whose name looks like one of the core's temp files, as `/`-separated paths.
fn leftovers(root: &Path) -> Vec<String> {
    let mut found = Vec::new();
    let mut pending: Vec<PathBuf> = vec![root.to_path_buf()];
    while let Some(dir) = pending.pop() {
        for entry in fs::read_dir(&dir).unwrap().flatten() {
            let path = entry.path();
            if path.is_dir() {
                pending.push(path);
            } else if entry.file_name().to_string_lossy().starts_with(TEMP_PREFIX) {
                let relative = path.strip_prefix(root).unwrap();
                found.push(relative.to_string_lossy().replace('\\', "/"));
            }
        }
    }
    found
}

/// Waits until the core's temp file shows up beside `folder`'s Documents, which means a save is partway
/// through. Gives up after `limit` and returns whether it saw one.
fn wait_for_temp_file(folder: &Path, limit: Duration) -> bool {
    let started = Instant::now();
    while started.elapsed() < limit {
        let seen = fs::read_dir(folder).is_ok_and(|entries| {
            entries
                .flatten()
                .any(|entry| entry.file_name().to_string_lossy().starts_with(TEMP_PREFIX))
        });
        if seen {
            return true;
        }
        std::hint::spin_loop();
    }
    false
}

/// Runs `save-loop` for four saves and returns how long it took to the first one (start up included) and
/// the time one more save takes, so the kills can be spread over the real timing of this machine.
fn calibrate(project: &Path) -> (Duration, Duration) {
    let started = Instant::now();
    let mut child = lazuli()
        .arg("save-loop")
        .arg(project)
        .arg("Manuscript/Chapter")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit())
        .spawn()
        .unwrap();
    let mut lines = BufReader::new(child.stdout.take().unwrap());
    let mut line = String::new();
    let mut wait_for_save = |line: &mut String| {
        line.clear();
        assert!(lines.read_line(line).unwrap() > 0, "save-loop stopped");
    };
    wait_for_save(&mut line);
    let first = started.elapsed();
    let later = Instant::now();
    for _ in 0..3 {
        wait_for_save(&mut line);
    }
    let cycle = later.elapsed() / 3;
    let _ = child.kill();
    let _ = child.wait();
    (first, cycle)
}

#[test]
fn a_killed_save_leaves_the_old_text_or_the_new_text() {
    let seed = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos() as u64
        | 1;
    let mut rng = Rng(seed);
    let (a, b) = (loop_text('A'), loop_text('B'));

    let dir = tempfile::tempdir().unwrap();
    let ok = |status: std::process::ExitStatus| assert!(status.success());
    ok(lazuli()
        .arg("new")
        .arg(dir.path())
        .arg("Novel")
        .stdout(Stdio::null())
        .status()
        .unwrap());
    let project = dir.path().join("Novel");
    ok(lazuli()
        .arg("add")
        .arg(&project)
        .args(["Manuscript", "Chapter"])
        .stdout(Stdio::null())
        .status()
        .unwrap());
    let target = project.join("Manuscript").join("Chapter.md");
    fs::write(&target, &a).unwrap();

    let (first, cycle) = calibrate(&project);
    let window = (first + cycle * 2).as_micros().max(1) as u64;
    let (mut kills, mut saw_b, mut temp_left_behind, mut caught_writing) = (0, 0, 0, 0);
    for round in 0..ROUNDS {
        for kill in 0..KILLS_PER_ROUND {
            let mut child = lazuli()
                .arg("save-loop")
                .arg(&project)
                .arg("Manuscript/Chapter")
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .unwrap();
            if kill == 0 {
                // A random moment anywhere in the start up and the first saves.
                sleep(Duration::from_micros(rng.next() % window));
            } else {
                // A random moment just after a save began writing its temp file.
                let limit = Duration::from_micros(window * 4) + Duration::from_secs(2);
                caught_writing += usize::from(wait_for_temp_file(target.parent().unwrap(), limit));
                sleep(Duration::from_micros(rng.next() % 1_500));
            }
            let _ = child.kill();
            let _ = child.wait();
            kills += 1;

            let bytes = fs::read(&target).unwrap();
            let is_a = bytes == a.as_bytes();
            let is_b = bytes == b.as_bytes();
            assert!(
                is_a || is_b,
                "round {round}: the target is neither text A nor text B ({} bytes, seed {seed})",
                bytes.len()
            );
            saw_b += usize::from(is_b);
            temp_left_behind += usize::from(!leftovers(&project).is_empty());

            let opened = lazuli()
                .arg("tree")
                .arg(&project)
                .stdout(Stdio::null())
                .status()
                .unwrap();
            assert!(
                opened.success(),
                "round {round}: reopening failed (seed {seed})"
            );
            assert_eq!(
                leftovers(&project),
                Vec::<String>::new(),
                "round {round}: temp files left after open (seed {seed})"
            );
        }
    }
    assert_eq!(kills, ROUNDS * KILLS_PER_ROUND);
    // The kills must reach saves: if no child ever wrote text B, the test proved nothing.
    assert!(saw_b > 0, "no save finished before a kill (seed {seed})");
    // The kills must also reach a save partway through its write, or the temp file check proves nothing.
    assert!(
        caught_writing > 0,
        "no save was caught writing (seed {seed})"
    );
    assert!(
        temp_left_behind > 0,
        "no kill left a temp file (seed {seed})"
    );
    eprintln!("first save {first:?}, one save {cycle:?}, kills {kills}, caught writing {caught_writing}, B seen {saw_b}, temp left before open {temp_left_behind}");
}

#[test]
fn save_loop_is_hidden_from_help() {
    let help = lazuli().arg("--help").output().unwrap();
    let help = String::from_utf8_lossy(&help.stdout);
    assert!(help.contains("snapshot"), "help lists no commands:\n{help}");
    assert!(!help.contains("save-loop"), "save-loop shows in help");
}
