use lazuli_core::snapshots::{self, SnapshotReason, Stored};
use serde_json::Value;
use std::fs;
use std::path::Path;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

fn at(secs: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(secs)
}

struct Setup {
    _dir: tempfile::TempDir,
    lazuli: std::path::PathBuf,
    rescue: std::path::PathBuf,
}

fn setup() -> Setup {
    let dir = tempfile::tempdir().unwrap();
    let lazuli = dir.path().join("Novel/.lazuli");
    fs::create_dir_all(&lazuli).unwrap();
    let rescue = dir.path().join("data/rescue");
    Setup {
        _dir: dir,
        lazuli,
        rescue,
    }
}

fn write(s: &Setup, id: &str, bytes: &[u8], reason: SnapshotReason, secs: u64) -> Stored {
    snapshots::write_at(
        &s.lazuli,
        Some(&s.rescue),
        "Novel",
        id,
        bytes,
        reason,
        at(secs),
    )
    .unwrap()
}

fn entries(s: &Setup, id: &str) -> Vec<Value> {
    let bytes = fs::read(s.lazuli.join("snapshots").join(id).join("snapshots.json")).unwrap();
    serde_json::from_slice(&bytes).unwrap()
}

fn names(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(dir)
        .unwrap()
        .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    names.sort();
    names
}

#[test]
fn the_file_name_is_the_utc_time() {
    let s = setup();
    let stored = write(
        &s,
        "ID1",
        b"hello",
        SnapshotReason::OutsideConflict,
        1709210096,
    );
    assert_eq!(
        stored,
        Stored::Project {
            file: "2024-02-29T12-34-56Z.md".to_string()
        }
    );
    let file = s.lazuli.join("snapshots/ID1/2024-02-29T12-34-56Z.md");
    assert_eq!(fs::read(file).unwrap(), b"hello");
    let epoch = write(&s, "ID2", b"x", SnapshotReason::Deleted, 31536000);
    assert_eq!(
        epoch,
        Stored::Project {
            file: "1971-01-01T00-00-00Z.md".to_string()
        }
    );
}

#[test]
fn a_snapshot_holds_the_exact_bytes() {
    let s = setup();
    let bytes = b"\xEF\xBB\xBFone\r\ntwo\r\n";
    write(&s, "ID1", bytes, SnapshotReason::CloseAnyway, 1709210096);
    let file = s.lazuli.join("snapshots/ID1/2024-02-29T12-34-56Z.md");
    assert_eq!(fs::read(file).unwrap(), bytes);
}

#[test]
fn snapshots_in_the_same_second_get_a_number_suffix() {
    let s = setup();
    let first = write(&s, "ID1", b"1", SnapshotReason::OutsideConflict, 1796871024);
    let second = write(&s, "ID1", b"2", SnapshotReason::OutsideConflict, 1796871024);
    let third = write(&s, "ID1", b"3", SnapshotReason::Deleted, 1796871024);
    let file = |stored: &Stored| match stored {
        Stored::Project { file } => file.clone(),
        Stored::Rescue { .. } => panic!("not a rescue write"),
    };
    assert_eq!(file(&first), "2026-12-10T02-50-24Z.md");
    assert_eq!(file(&second), "2026-12-10T02-50-24Z 2.md");
    assert_eq!(file(&third), "2026-12-10T02-50-24Z 3.md");
    let dir = s.lazuli.join("snapshots/ID1");
    assert_eq!(names(&dir).len(), 4);
}

#[test]
fn snapshots_json_lists_each_snapshot() {
    let s = setup();
    write(&s, "ID1", b"1", SnapshotReason::OutsideConflict, 1796871024);
    write(&s, "ID1", b"2", SnapshotReason::Deleted, 1796871025);
    write(&s, "ID1", b"3", SnapshotReason::CloseAnyway, 1796871025);
    let list = entries(&s, "ID1");
    assert_eq!(list.len(), 3);
    assert_eq!(list[0]["file"], "2026-12-10T02-50-24Z.md");
    assert_eq!(list[0]["reason"], "outside-conflict");
    assert_eq!(list[0]["created"], "2026-12-10T02:50:24Z");
    assert_eq!(list[1]["reason"], "deleted");
    assert_eq!(list[2]["file"], "2026-12-10T02-50-25Z 2.md");
    assert_eq!(list[2]["reason"], "close-anyway");
    assert_eq!(snapshots::list(&s.lazuli, "ID1").len(), 3);
    assert!(snapshots::list(&s.lazuli, "NOPE").is_empty());
}

#[test]
fn only_the_twenty_newest_automatic_snapshots_are_kept() {
    let s = setup();
    for n in 0..25u64 {
        write(
            &s,
            "ID1",
            format!("v{n}").as_bytes(),
            SnapshotReason::OutsideConflict,
            1796871000 + n,
        );
    }
    let dir = s.lazuli.join("snapshots/ID1");
    let list = entries(&s, "ID1");
    assert_eq!(list.len(), 20);
    assert_eq!(names(&dir).len(), 21);
    assert!(!dir.join("2026-12-10T02-50-00Z.md").exists());
    assert!(!dir.join("2026-12-10T02-50-04Z.md").exists());
    assert_eq!(
        fs::read(dir.join("2026-12-10T02-50-05Z.md")).unwrap(),
        b"v5"
    );
    assert_eq!(list[0]["file"], "2026-12-10T02-50-05Z.md");
}

#[test]
fn retention_never_deletes_a_file_lazuli_did_not_write() {
    let s = setup();
    let dir = s.lazuli.join("snapshots/ID1");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("my notes.md"), "mine").unwrap();
    fs::write(dir.join("2020-01-01T00-00-00Z.md"), "unlisted old file").unwrap();
    let manual = serde_json::json!([{
        "file": "2019-01-01T00-00-00Z.md",
        "reason": "manual",
        "created": "2019-01-01T00:00:00Z",
        "title": "Before the rewrite"
    }]);
    fs::write(dir.join("snapshots.json"), manual.to_string()).unwrap();
    fs::write(dir.join("2019-01-01T00-00-00Z.md"), "titled").unwrap();
    for n in 0..30u64 {
        write(&s, "ID1", b"x", SnapshotReason::Deleted, 1796871000 + n);
    }
    assert_eq!(fs::read(dir.join("my notes.md")).unwrap(), b"mine");
    assert!(dir.join("2020-01-01T00-00-00Z.md").exists());
    assert!(dir.join("2019-01-01T00-00-00Z.md").exists());
    let list = entries(&s, "ID1");
    assert_eq!(list.len(), 21);
    assert_eq!(list[0]["title"], "Before the rewrite");
}

#[test]
fn retention_is_per_item() {
    let s = setup();
    for n in 0..22u64 {
        write(&s, "ID1", b"a", SnapshotReason::Deleted, 1796871000 + n);
    }
    write(&s, "ID2", b"b", SnapshotReason::Deleted, 1796871000);
    assert_eq!(entries(&s, "ID1").len(), 20);
    assert_eq!(entries(&s, "ID2").len(), 1);
}

#[test]
fn a_damaged_snapshots_json_is_replaced_and_files_are_kept() {
    let s = setup();
    let dir = s.lazuli.join("snapshots/ID1");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("snapshots.json"), "{ not json").unwrap();
    write(&s, "ID1", b"1", SnapshotReason::Deleted, 1796871000);
    assert_eq!(entries(&s, "ID1").len(), 1);
    assert_eq!(
        fs::read_to_string(dir.join("snapshots.json.damaged")).unwrap(),
        "{ not json"
    );
}

#[test]
fn a_list_entry_naming_a_path_is_never_deleted() {
    let s = setup();
    let dir = s.lazuli.join("snapshots/ID1");
    fs::create_dir_all(&dir).unwrap();
    let outside = s.lazuli.join("Chapter.md");
    fs::write(&outside, "user text").unwrap();
    let evil = serde_json::json!([{
        "file": "../../Chapter.md",
        "reason": "deleted",
        "created": "2000-01-01T00:00:00Z"
    }]);
    fs::write(dir.join("snapshots.json"), evil.to_string()).unwrap();
    for n in 0..30u64 {
        write(&s, "ID1", b"x", SnapshotReason::Deleted, 1796871000 + n);
    }
    assert_eq!(fs::read(&outside).unwrap(), b"user text");
}

#[test]
fn the_snapshot_just_written_survives_a_clock_set_back() {
    let s = setup();
    for n in 0..20u64 {
        write(&s, "ID1", b"new", SnapshotReason::Deleted, 1796871000 + n);
    }
    let stored = write(&s, "ID1", b"old", SnapshotReason::Deleted, 1000);
    let Stored::Project { file } = stored else {
        panic!("stored in the project")
    };
    assert!(s.lazuli.join("snapshots/ID1").join(file).exists());
    assert_eq!(entries(&s, "ID1").len(), 20);
}

#[test]
fn a_second_damaged_list_keeps_the_first_damaged_copy() {
    let s = setup();
    let dir = s.lazuli.join("snapshots/ID1");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("snapshots.json"), "first bad").unwrap();
    write(&s, "ID1", b"1", SnapshotReason::Deleted, 1796871000);
    fs::write(dir.join("snapshots.json"), "second bad").unwrap();
    write(&s, "ID1", b"2", SnapshotReason::Deleted, 1796871001);
    assert_eq!(
        fs::read_to_string(dir.join("snapshots.json.damaged")).unwrap(),
        "first bad"
    );
    assert_eq!(
        fs::read_to_string(dir.join("snapshots.json.damaged 2")).unwrap(),
        "second bad"
    );
}

#[cfg(unix)]
#[test]
fn a_read_only_project_falls_back_to_the_rescue_folder() {
    use std::os::unix::fs::PermissionsExt;
    let s = setup();
    let snaps = s.lazuli.join("snapshots");
    fs::create_dir_all(&snaps).unwrap();
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o555)).unwrap();
    let stored = write(
        &s,
        "ID1",
        b"saved text",
        SnapshotReason::CloseAnyway,
        1796871024,
    );
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o755)).unwrap();
    let Stored::Rescue { path } = stored else {
        panic!("expected the rescue folder, got {stored:?}");
    };
    assert_eq!(path, s.rescue.join("Novel/ID1-2026-12-10T02-50-24Z.md"));
    assert_eq!(fs::read(&path).unwrap(), b"saved text");
    assert!(names(&snaps).is_empty());
    let again = write(
        &s,
        "ID1",
        b"second",
        SnapshotReason::CloseAnyway,
        1796871024,
    );
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o755)).unwrap();
    assert!(matches!(again, Stored::Project { .. }));
}

#[cfg(unix)]
#[test]
fn no_rescue_folder_and_a_read_only_project_is_an_error() {
    use std::os::unix::fs::PermissionsExt;
    let s = setup();
    let snaps = s.lazuli.join("snapshots");
    fs::create_dir_all(&snaps).unwrap();
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o555)).unwrap();
    let result = snapshots::write_at(
        &s.lazuli,
        None,
        "Novel",
        "ID1",
        b"x",
        SnapshotReason::Deleted,
        at(1796871024),
    );
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o755)).unwrap();
    assert!(result.is_err());
}

#[cfg(unix)]
#[test]
fn two_rescue_writes_in_one_second_do_not_overwrite_each_other() {
    use std::os::unix::fs::PermissionsExt;
    let s = setup();
    let snaps = s.lazuli.join("snapshots");
    fs::create_dir_all(&snaps).unwrap();
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o555)).unwrap();
    let a = write(&s, "ID1", b"a", SnapshotReason::CloseAnyway, 1796871024);
    let b = write(&s, "ID1", b"b", SnapshotReason::CloseAnyway, 1796871024);
    fs::set_permissions(&snaps, fs::Permissions::from_mode(0o755)).unwrap();
    let (Stored::Rescue { path: a }, Stored::Rescue { path: b }) = (a, b) else {
        panic!("expected rescue writes");
    };
    assert_ne!(a, b);
    assert_eq!(fs::read(a).unwrap(), b"a");
    assert_eq!(fs::read(b).unwrap(), b"b");
}

#[test]
fn reasons_have_their_json_names() {
    assert_eq!(SnapshotReason::OutsideConflict.as_str(), "outside-conflict");
    assert_eq!(
        "deleted".parse::<SnapshotReason>(),
        Ok(SnapshotReason::Deleted)
    );
    assert_eq!(
        "close-anyway".parse::<SnapshotReason>(),
        Ok(SnapshotReason::CloseAnyway)
    );
    assert!("other".parse::<SnapshotReason>().is_err());
}
