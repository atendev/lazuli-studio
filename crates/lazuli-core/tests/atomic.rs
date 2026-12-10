use lazuli_core::atomic::{remove_leftovers, write, TEMP_PREFIX, TEMP_SUFFIX};
use lazuli_core::CoreError;
use std::fs;
use std::path::Path;

fn names(dir: &Path) -> Vec<String> {
    let mut v: Vec<String> = fs::read_dir(dir)
        .unwrap()
        .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    v.sort();
    v
}

#[test]
fn creates_a_new_file() {
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("a.md");
    write(&target, b"hello\n").unwrap();
    assert_eq!(fs::read(&target).unwrap(), b"hello\n");
    assert_eq!(names(dir.path()), ["a.md"]);
}

#[test]
fn replaces_old_bytes_with_new_bytes_and_leaves_no_temp_file() {
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("a.md");
    fs::write(&target, b"old old old").unwrap();
    write(&target, b"new").unwrap();
    assert_eq!(fs::read(&target).unwrap(), b"new");
    assert_eq!(names(dir.path()), ["a.md"]);
}

#[test]
fn writes_binary_and_empty_content_exactly() {
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("b.bin");
    let bytes: Vec<u8> = (0..=255).collect();
    write(&target, &bytes).unwrap();
    assert_eq!(fs::read(&target).unwrap(), bytes);
    write(&target, b"").unwrap();
    assert_eq!(fs::read(&target).unwrap(), b"");
}

#[test]
fn a_failed_write_leaves_the_old_bytes_and_no_temp_file() {
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("occupied");
    fs::create_dir(&target).unwrap();
    fs::write(target.join("keep.md"), b"keep").unwrap();
    let err = write(&target, b"new").unwrap_err();
    assert!(matches!(err, CoreError::Io { .. }), "{err:?}");
    assert_eq!(fs::read(target.join("keep.md")).unwrap(), b"keep");
    assert_eq!(names(dir.path()), ["occupied"]);
}

#[cfg(unix)]
#[test]
fn a_read_only_folder_returns_io_and_leaves_the_target_untouched() {
    use std::os::unix::fs::PermissionsExt;
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("a.md");
    fs::write(&target, b"old").unwrap();
    fs::set_permissions(dir.path(), fs::Permissions::from_mode(0o555)).unwrap();
    let can_still_write = fs::File::create(dir.path().join("probe")).is_ok();
    let result = write(&target, b"new");
    fs::set_permissions(dir.path(), fs::Permissions::from_mode(0o755)).unwrap();
    if can_still_write {
        return; // running as root: permissions do not apply
    }
    assert!(matches!(result, Err(CoreError::Io { .. })), "{result:?}");
    assert_eq!(fs::read(&target).unwrap(), b"old");
    assert_eq!(names(dir.path()), ["a.md"]);
}

#[cfg(unix)]
#[test]
fn keeps_the_permissions_of_an_existing_file() {
    use std::os::unix::fs::PermissionsExt;
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("a.md");
    fs::write(&target, b"old").unwrap();
    fs::set_permissions(&target, fs::Permissions::from_mode(0o640)).unwrap();
    write(&target, b"new").unwrap();
    let mode = fs::metadata(&target).unwrap().permissions().mode() & 0o777;
    assert_eq!(mode, 0o640);
}

#[cfg(unix)]
#[test]
fn a_new_file_gets_the_mode_a_plain_create_would() {
    use std::os::unix::fs::PermissionsExt;
    let dir = tempfile::tempdir().unwrap();
    let plain = dir.path().join("plain.md");
    fs::write(&plain, b"x").unwrap();
    let target = dir.path().join("a.md");
    write(&target, b"x").unwrap();
    let mode = |p: &Path| fs::metadata(p).unwrap().permissions().mode() & 0o777;
    assert_eq!(mode(&target), mode(&plain));
}

#[test]
fn removes_only_leftover_temp_files_from_its_own_writes() {
    let dir = tempfile::tempdir().unwrap();
    let nested = dir.path().join("Part 1");
    fs::create_dir(&nested).unwrap();
    let ours_top = dir.path().join(format!("{TEMP_PREFIX}AbC123{TEMP_SUFFIX}"));
    let ours_nested = nested.join(format!("{TEMP_PREFIX}xyz{TEMP_SUFFIX}"));
    fs::write(&ours_top, b"partial").unwrap();
    fs::write(&ours_nested, b"partial").unwrap();
    fs::write(dir.path().join("Chapter.md"), b"text").unwrap();
    fs::write(dir.path().join("notes.tmp"), b"someone else's").unwrap();
    fs::write(dir.path().join(".hidden.tmp"), b"someone else's").unwrap();
    fs::write(dir.path().join(format!("{TEMP_PREFIX}no-suffix")), b"x").unwrap();

    let mut removed = remove_leftovers(dir.path()).unwrap();
    removed.sort();
    assert_eq!(removed, {
        let mut want = vec![ours_top.clone(), ours_nested.clone()];
        want.sort();
        want
    });
    assert!(!ours_top.exists() && !ours_nested.exists());
    assert_eq!(
        names(dir.path()),
        [
            ".hidden.tmp".to_string(),
            format!("{TEMP_PREFIX}no-suffix"),
            "Chapter.md".to_string(),
            "Part 1".to_string(),
            "notes.tmp".to_string(),
        ]
    );
}

#[test]
fn remove_leftovers_on_a_missing_folder_is_not_found() {
    let dir = tempfile::tempdir().unwrap();
    let err = remove_leftovers(&dir.path().join("nope")).unwrap_err();
    assert_eq!(err, CoreError::NotFound);
}

#[cfg(unix)]
#[test]
fn remove_leftovers_does_not_follow_symlinked_folders() {
    let outside = tempfile::tempdir().unwrap();
    let stray = outside.path().join(format!("{TEMP_PREFIX}q{TEMP_SUFFIX}"));
    fs::write(&stray, b"not ours to touch").unwrap();
    let dir = tempfile::tempdir().unwrap();
    std::os::unix::fs::symlink(outside.path(), dir.path().join("link")).unwrap();
    assert!(remove_leftovers(dir.path()).unwrap().is_empty());
    assert!(stray.exists());
}
