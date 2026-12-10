use lazuli_core::binder::{ItemKind, Parent, Section};
use lazuli_core::document::{Opened, SaveOutcome};
use lazuli_core::index::hash_bytes;
use lazuli_core::project::{Project, Registry};
use lazuli_core::CoreError;
use proptest::prelude::*;
use std::fs;
use std::path::PathBuf;

const MS: Parent = Parent::Section(Section::Manuscript);

/// A Project with one Document whose file holds `bytes`.
fn with_file(bytes: &[u8]) -> (tempfile::TempDir, Project, String, PathBuf) {
    let dir = tempfile::tempdir().unwrap();
    let mut project = Registry::default().create(dir.path(), "Novel").unwrap();
    let node = project
        .item_create(&MS, None, ItemKind::Document, Some("Chapter"))
        .unwrap();
    let path = project.root().join("Manuscript").join(&node.name);
    fs::write(&path, bytes).unwrap();
    (dir, project, node.id, path)
}

fn open(project: &mut Project, id: &str) -> Opened {
    project.document_open(id).unwrap()
}

#[test]
fn open_returns_lf_text_and_the_hash_of_the_file_bytes() {
    let raw = b"\xEF\xBB\xBFOne\r\nTwo\r\n";
    let (_d, mut p, id, _) = with_file(raw);
    let opened = open(&mut p, &id);
    assert_eq!(opened.text, "One\nTwo\n");
    assert_eq!(opened.hash, hash_bytes(raw));
}

#[test]
fn open_sets_the_base_from_disk_every_time() {
    let (_d, mut p, id, path) = with_file(b"first\n");
    let first = open(&mut p, &id);
    fs::write(&path, b"changed outside\n").unwrap();
    let second = open(&mut p, &id);
    assert_ne!(first.hash, second.hash);
    assert_eq!(second.text, "changed outside\n");
    assert_eq!(p.document_base_hash(), Some(second.hash.as_str()));
    let out = p
        .document_save(&id, &second.hash, "changed outside\nmore\n")
        .unwrap();
    assert!(matches!(out, SaveOutcome::Saved { .. }));
}

#[test]
fn open_a_folder_or_unknown_id_is_not_found() {
    let (_d, mut p, _id, _) = with_file(b"x");
    let folder = p
        .item_create(&MS, None, ItemKind::Folder, Some("Part"))
        .unwrap();
    assert_eq!(p.document_open(&folder.id), Err(CoreError::NotFound));
    assert_eq!(p.document_open("nope"), Err(CoreError::NotFound));
}

#[test]
fn save_writes_when_the_disk_hash_equals_the_base() {
    let raw = b"\xEF\xBB\xBFOne\r\nTwo\r\n";
    let (_d, mut p, id, path) = with_file(raw);
    let opened = open(&mut p, &id);
    let out = p
        .document_save(&id, &opened.hash, "One\nTwo edited\n")
        .unwrap();
    let new_bytes = b"\xEF\xBB\xBFOne\r\nTwo edited\r\n";
    assert_eq!(fs::read(&path).unwrap(), new_bytes);
    assert_eq!(
        out,
        SaveOutcome::Saved {
            hash: hash_bytes(new_bytes)
        }
    );
    assert_eq!(p.document_base_hash(), Some(hash_bytes(new_bytes).as_str()));
}

#[test]
fn save_moves_the_base_so_the_next_save_with_the_new_hash_writes_again() {
    let (_d, mut p, id, path) = with_file(b"a\n");
    let opened = open(&mut p, &id);
    let SaveOutcome::Saved { hash } = p.document_save(&id, &opened.hash, "b\n").unwrap() else {
        panic!("expected Saved");
    };
    let out = p.document_save(&id, &hash, "c\n").unwrap();
    assert!(matches!(out, SaveOutcome::Saved { .. }));
    assert_eq!(fs::read(&path).unwrap(), b"c\n");
}

#[test]
fn save_updates_the_hash_cache_in_index_json() {
    let (_d, mut p, id, _) = with_file(b"a\n");
    let opened = open(&mut p, &id);
    let SaveOutcome::Saved { hash } = p.document_save(&id, &opened.hash, "b\n").unwrap() else {
        panic!("expected Saved");
    };
    let index: serde_json::Value =
        serde_json::from_slice(&fs::read(p.root().join(".lazuli/index.json")).unwrap()).unwrap();
    assert_eq!(index[&id], hash);
}

#[test]
fn unedited_save_writes_nothing_and_returns_unchanged() {
    let (_d, mut p, id, path) = with_file(b"same\n");
    let opened = open(&mut p, &id);
    let before = fs::metadata(&path).unwrap().modified().unwrap();
    let out = p.document_save(&id, &opened.hash, &opened.text).unwrap();
    assert_eq!(
        out,
        SaveOutcome::Unchanged {
            hash: opened.hash.clone()
        }
    );
    assert_eq!(fs::metadata(&path).unwrap().modified().unwrap(), before);
}

#[test]
fn unchanged_when_the_disk_already_holds_the_text_and_the_base_moves() {
    let (_d, mut p, id, path) = with_file(b"old\n");
    let opened = open(&mut p, &id);
    fs::write(&path, b"new\n").unwrap();
    let out = p.document_save(&id, &opened.hash, "new\n").unwrap();
    let hash = hash_bytes(b"new\n");
    assert_eq!(out, SaveOutcome::Unchanged { hash: hash.clone() });
    assert_eq!(p.document_base_hash(), Some(hash.as_str()));
    assert_eq!(fs::read(&path).unwrap(), b"new\n");
    let out = p.document_save(&id, &hash, "newer\n").unwrap();
    assert!(matches!(out, SaveOutcome::Saved { .. }));
}

#[test]
fn missing_when_the_file_is_gone() {
    let (_d, mut p, id, path) = with_file(b"x\n");
    let opened = open(&mut p, &id);
    fs::remove_file(&path).unwrap();
    let out = p.document_save(&id, &opened.hash, "y\n").unwrap();
    assert_eq!(out, SaveOutcome::Missing);
    assert!(!path.exists());
}

#[test]
fn a_changed_disk_with_other_text_is_a_conflict_and_nothing_is_written() {
    let (_d, mut p, id, path) = with_file(b"base\n");
    let opened = open(&mut p, &id);
    fs::write(&path, b"someone else\r\n").unwrap();
    let out = p.document_save(&id, &opened.hash, "mine\n").unwrap();
    assert_eq!(
        out,
        SaveOutcome::Conflict {
            disk_text: "someone else\n".to_string(),
            disk_hash: hash_bytes(b"someone else\r\n"),
        }
    );
    assert_eq!(fs::read(&path).unwrap(), b"someone else\r\n");
    assert_eq!(p.document_base_hash(), Some(opened.hash.as_str()));
}

#[test]
fn save_for_a_document_that_is_not_open_is_not_found() {
    let (_d, mut p, id, _) = with_file(b"x\n");
    assert_eq!(
        p.document_save(&id, "0000", "y\n"),
        Err(CoreError::NotFound)
    );
    let opened = open(&mut p, &id);
    p.document_close();
    assert_eq!(p.document_base_hash(), None);
    assert_eq!(
        p.document_save(&id, &opened.hash, "y\n"),
        Err(CoreError::NotFound)
    );
}

#[cfg(unix)]
#[test]
fn a_failed_write_leaves_the_base_and_the_file_unchanged() {
    use std::os::unix::fs::PermissionsExt;
    let (_d, mut p, id, path) = with_file(b"keep\n");
    let opened = open(&mut p, &id);
    let folder = path.parent().unwrap().to_path_buf();
    fs::set_permissions(&folder, fs::Permissions::from_mode(0o555)).unwrap();
    if fs::File::create(folder.join("probe")).is_ok() {
        fs::set_permissions(&folder, fs::Permissions::from_mode(0o755)).unwrap();
        return; // running as a user who ignores permissions
    }
    let result = p.document_save(&id, &opened.hash, "lost\n");
    fs::set_permissions(&folder, fs::Permissions::from_mode(0o755)).unwrap();
    assert!(matches!(result, Err(CoreError::Io { .. })));
    assert_eq!(fs::read(&path).unwrap(), b"keep\n");
    assert_eq!(p.document_base_hash(), Some(opened.hash.as_str()));
    let retry = p.document_save(&id, &opened.hash, "lost\n").unwrap();
    assert!(matches!(retry, SaveOutcome::Saved { .. }));
}

#[test]
fn a_file_that_is_not_utf8_is_not_text_and_is_never_written() {
    let raw = b"caf\xE9\n";
    let (_d, mut p, id, path) = with_file(raw);
    assert_eq!(p.document_open(&id), Err(CoreError::NotText));
    assert_eq!(p.document_base_hash(), None);
    assert_eq!(
        p.document_save(&id, &hash_bytes(raw), "x\n"),
        Err(CoreError::NotFound)
    );
    assert_eq!(fs::read(&path).unwrap(), raw);
}

#[test]
fn a_file_over_16_mb_is_not_text() {
    let big = vec![b'a'; 16 * 1024 * 1024 + 1];
    let (_d, mut p, id, path) = with_file(&big);
    assert_eq!(p.document_open(&id), Err(CoreError::NotText));
    assert_eq!(fs::read(&path).unwrap().len(), big.len());
}

#[test]
fn a_file_of_exactly_16_mb_opens() {
    let limit = vec![b'a'; 16 * 1024 * 1024];
    let (_d, mut p, id, _) = with_file(&limit);
    assert_eq!(open(&mut p, &id).text.len(), limit.len());
}

#[test]
fn a_disk_that_turned_into_binary_is_not_text_on_save_and_stays_untouched() {
    let (_d, mut p, id, path) = with_file(b"ok\n");
    let opened = open(&mut p, &id);
    fs::write(&path, b"\xFF\xFE\x00").unwrap();
    assert_eq!(
        p.document_save(&id, &opened.hash, "mine\n"),
        Err(CoreError::NotText)
    );
    assert_eq!(fs::read(&path).unwrap(), b"\xFF\xFE\x00");
}

#[test]
fn a_save_that_would_grow_past_16_mb_is_refused_and_not_written() {
    let (_d, mut p, id, path) = with_file(b"small\n");
    let opened = open(&mut p, &id);
    let huge = "a".repeat(16 * 1024 * 1024 + 1);
    assert_eq!(
        p.document_save(&id, &opened.hash, &huge),
        Err(CoreError::NotText)
    );
    assert_eq!(fs::read(&path).unwrap(), b"small\n");
}

#[test]
fn mixed_endings_open_as_lf_and_an_unedited_save_leaves_the_file_alone() {
    let raw = b"a\r\nb\nc\r\nd\n\r";
    let (_d, mut p, id, path) = with_file(raw);
    let opened = open(&mut p, &id);
    assert_eq!(opened.text, "a\nb\nc\nd\n\n");
    let out = p.document_save(&id, &opened.hash, &opened.text).unwrap();
    assert!(matches!(out, SaveOutcome::Unchanged { .. }));
    assert_eq!(fs::read(&path).unwrap(), raw);
}

#[test]
fn an_edited_mixed_file_is_written_with_its_most_common_ending() {
    // two CRLF, one LF
    let (_d, mut p, id, path) = with_file(b"a\r\nb\nc\r\n");
    let opened = open(&mut p, &id);
    p.document_save(&id, &opened.hash, "a\nB\nc\n").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\r\nB\r\nc\r\n");
    // two LF, one CRLF
    let (_d, mut p, id, path) = with_file(b"a\nb\r\nc\n");
    let opened = open(&mut p, &id);
    p.document_save(&id, &opened.hash, "a\nB\nc\n").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\nB\nc\n");
}

#[test]
fn a_lone_cr_counts_as_a_line_ending() {
    let (_d, mut p, id, path) = with_file(b"a\rb\rc\n");
    let opened = open(&mut p, &id);
    assert_eq!(opened.text, "a\nb\nc\n");
    p.document_save(&id, &opened.hash, "a\nB\nc\n").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\rB\rc\r");
}

#[test]
fn line_breaks_in_the_text_sent_to_save_never_double_up() {
    let (_d, mut p, id, path) = with_file(b"a\r\nb\r\n");
    let opened = open(&mut p, &id);
    p.document_save(&id, &opened.hash, "a\r\nB\rc\n").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\r\nB\r\nc\r\n");
    let opened = open(&mut p, &id);
    let out = p.document_save(&id, &opened.hash, "a\r\nB\rc\n").unwrap();
    assert!(matches!(out, SaveOutcome::Unchanged { .. }));
}

#[test]
fn ties_between_line_endings_prefer_lf_then_crlf() {
    let (_d, mut p, id, path) = with_file(b"a\r\nb\nc");
    let opened = open(&mut p, &id);
    p.document_save(&id, &opened.hash, "a\nB\nc").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\nB\nc");
    let (_d, mut p, id, path) = with_file(b"a\r\nb\rc");
    let opened = open(&mut p, &id);
    p.document_save(&id, &opened.hash, "a\nB\nc").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\r\nB\r\nc");
    let (_d, mut p, id, path) = with_file(b"a\nb\rc");
    let opened = open(&mut p, &id);
    p.document_save(&id, &opened.hash, "a\nB\nc").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\nB\nc");
}

#[test]
fn the_final_newline_is_never_added_or_removed() {
    let (_d, mut p, id, path) = with_file(b"a\r\nb");
    let opened = open(&mut p, &id);
    assert_eq!(opened.text, "a\nb");
    p.document_save(&id, &opened.hash, "a\nB").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"a\r\nB");
}

#[test]
fn a_bom_is_kept_on_save_and_only_the_leading_one_is_stripped() {
    let (_d, mut p, id, path) = with_file(b"\xEF\xBB\xBF\xEF\xBB\xBFx\n");
    let opened = open(&mut p, &id);
    assert_eq!(opened.text, "\u{FEFF}x\n");
    p.document_save(&id, &opened.hash, "\u{FEFF}y\n").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"\xEF\xBB\xBF\xEF\xBB\xBFy\n");
}

#[test]
fn an_empty_file_opens_and_saves() {
    let (_d, mut p, id, path) = with_file(b"");
    let opened = open(&mut p, &id);
    assert_eq!(opened.text, "");
    p.document_save(&id, &opened.hash, "hi\n").unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"hi\n");
}

#[test]
fn save_copy_writes_the_text_with_the_open_documents_endings() {
    let (dir, mut p, id, _) = with_file(b"\xEF\xBB\xBFa\r\nb\r\n");
    open(&mut p, &id);
    let dest = dir.path().join("copy.md");
    p.save_copy("a\nedited\n", &dest).unwrap();
    assert_eq!(fs::read(&dest).unwrap(), b"\xEF\xBB\xBFa\r\nedited\r\n");
}

#[test]
fn save_copy_without_an_open_document_writes_plain_lf_text() {
    let (dir, p, _id, _) = with_file(b"x\n");
    let dest = dir.path().join("copy.md");
    p.save_copy("a\nb\n", &dest).unwrap();
    assert_eq!(fs::read(&dest).unwrap(), b"a\nb\n");
}

#[test]
fn save_copy_into_a_missing_folder_fails_without_creating_it() {
    let (dir, p, _id, _) = with_file(b"x\n");
    let dest = dir.path().join("nope").join("copy.md");
    assert!(p.save_copy("a\n", &dest).is_err());
    assert!(!dir.path().join("nope").exists());
}

#[test]
fn save_outcomes_serialise_with_a_result_tag() {
    let json = serde_json::to_value(SaveOutcome::Saved { hash: "h".into() }).unwrap();
    assert_eq!(json, serde_json::json!({ "result": "Saved", "hash": "h" }));
    let json = serde_json::to_value(SaveOutcome::Missing).unwrap();
    assert_eq!(json, serde_json::json!({ "result": "Missing" }));
}

fn bom() -> impl Strategy<Value = bool> {
    any::<bool>()
}

fn line_ending() -> impl Strategy<Value = &'static str> {
    prop_oneof![Just("\n"), Just("\r\n")]
}

proptest! {
    #[test]
    fn an_unedited_save_is_byte_identical_for_any_bom_text_and_uniform_ending(
        bom in bom(),
        eol in line_ending(),
        lines in proptest::collection::vec("[^\r\n]{0,20}", 0..6),
        final_newline in any::<bool>(),
    ) {
        let mut body = lines.join(eol);
        if final_newline && !lines.is_empty() {
            body.push_str(eol);
        }
        let mut raw = Vec::new();
        if bom {
            raw.extend_from_slice(b"\xEF\xBB\xBF");
        }
        raw.extend_from_slice(body.as_bytes());
        let (_d, mut p, id, path) = with_file(&raw);
        let opened = p.document_open(&id).unwrap();
        prop_assert!(!opened.text.contains('\r'));
        p.document_save(&id, &opened.hash, &opened.text).unwrap();
        prop_assert_eq!(fs::read(&path).unwrap(), raw);
    }

    #[test]
    fn an_edited_save_of_a_uniform_file_keeps_bom_and_ending(
        bom in bom(),
        eol in line_ending(),
        lines in proptest::collection::vec("[a-z ]{1,10}", 1..5),
        extra in "[a-z]{1,5}",
    ) {
        let body = format!("{}{eol}", lines.join(eol));
        let mut raw = Vec::new();
        if bom {
            raw.extend_from_slice(b"\xEF\xBB\xBF");
        }
        raw.extend_from_slice(body.as_bytes());
        let (_d, mut p, id, path) = with_file(&raw);
        let opened = p.document_open(&id).unwrap();
        let edited = format!("{}{extra}\n", opened.text);
        p.document_save(&id, &opened.hash, &edited).unwrap();
        let mut want = Vec::new();
        if bom {
            want.extend_from_slice(b"\xEF\xBB\xBF");
        }
        want.extend_from_slice(edited.replace('\n', eol).as_bytes());
        prop_assert_eq!(fs::read(&path).unwrap(), want);
    }

    #[test]
    fn an_unedited_save_of_any_valid_utf8_text_leaves_the_bytes_alone(text in any::<String>()) {
        let (_d, mut p, id, path) = with_file(text.as_bytes());
        let opened = p.document_open(&id).unwrap();
        p.document_save(&id, &opened.hash, &opened.text).unwrap();
        prop_assert_eq!(fs::read(&path).unwrap(), text.into_bytes());
    }
}
