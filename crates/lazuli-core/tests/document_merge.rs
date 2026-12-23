use lazuli_core::binder::{ItemKind, Parent, Section};
use lazuli_core::document::{ResolveChoice, ResolveOutcome, SaveOutcome};
use lazuli_core::index::hash_bytes;
use lazuli_core::project::{Project, Registry};
use lazuli_core::snapshots::{self, SnapshotReason};
use std::fs;
use std::path::PathBuf;

const MS: Parent = Parent::Section(Section::Manuscript);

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

#[test]
fn a_save_from_a_stale_base_merges_an_outside_edit_elsewhere() {
    let (_d, mut p, id, path) = with_file(b"one\ntwo\nthree\n");
    let opened = p.document_open(&id).unwrap();
    fs::write(&path, b"one\ntwo\nTHREE\n").unwrap();
    let out = p
        .document_save(&id, &opened.hash, "ONE\ntwo\nthree\n")
        .unwrap();
    let merged = b"ONE\ntwo\nTHREE\n";
    assert_eq!(
        out,
        SaveOutcome::Merged {
            text: "ONE\ntwo\nTHREE\n".to_string(),
            hash: hash_bytes(merged)
        }
    );
    assert_eq!(fs::read(&path).unwrap(), merged);
    assert_eq!(p.document_base_hash(), Some(hash_bytes(merged).as_str()));
    let next = p
        .document_save(&id, &hash_bytes(merged), "ONE\ntwo\nTHREE\nfour\n")
        .unwrap();
    assert!(matches!(next, SaveOutcome::Saved { .. }));
}

#[test]
fn a_merge_keeps_the_files_line_endings() {
    let (_d, mut p, id, path) = with_file(b"one\r\ntwo\r\nthree\r\n");
    let opened = p.document_open(&id).unwrap();
    fs::write(&path, b"one\r\ntwo\r\nTHREE\r\n").unwrap();
    p.document_save(&id, &opened.hash, "ONE\ntwo\nthree\n")
        .unwrap();
    assert_eq!(fs::read(&path).unwrap(), b"ONE\r\ntwo\r\nTHREE\r\n");
}

#[test]
fn overlapping_edits_conflict_and_the_disk_is_untouched() {
    let (_d, mut p, id, path) = with_file(b"one\ntwo\nthree\n");
    let opened = p.document_open(&id).unwrap();
    fs::write(&path, b"one\nDEUX\nthree\n").unwrap();
    let out = p
        .document_save(&id, &opened.hash, "one\nTWO\nthree\n")
        .unwrap();
    assert!(matches!(out, SaveOutcome::Conflict { .. }));
    assert_eq!(fs::read(&path).unwrap(), b"one\nDEUX\nthree\n");
    assert_eq!(p.document_base_hash(), Some(opened.hash.as_str()));
}

#[test]
fn a_frontmatter_rewrite_beside_a_body_edit_merges() {
    let (_d, mut p, id, path) = with_file(b"---\ntitle: A\n---\nbody\nmore\n");
    let opened = p.document_open(&id).unwrap();
    fs::write(&path, b"---\ntitle: B\ntags: [x]\n---\nbody\nmore\n").unwrap();
    let out = p
        .document_save(&id, &opened.hash, "---\ntitle: A\n---\nBODY\nmore\n")
        .unwrap();
    assert!(matches!(out, SaveOutcome::Merged { .. }));
    assert_eq!(
        fs::read(&path).unwrap(),
        b"---\ntitle: B\ntags: [x]\n---\nBODY\nmore\n"
    );
}

fn conflicted() -> (tempfile::TempDir, Project, String, PathBuf, String) {
    let (d, mut p, id, path) = with_file(b"one\n");
    p.set_rescue_dir(Some(d.path().join("rescue")));
    p.document_open(&id).unwrap();
    fs::write(&path, b"outside\n").unwrap();
    let disk_hash = hash_bytes(b"outside\n");
    (d, p, id, path, disk_hash)
}

#[test]
fn keep_mine_writes_the_editor_text_and_snapshots_the_disk() {
    let (_d, mut p, id, path, disk_hash) = conflicted();
    let out = p
        .document_resolve(&id, &disk_hash, "mine\n", ResolveChoice::KeepMine)
        .unwrap();
    assert_eq!(
        out,
        ResolveOutcome::Resolved {
            text: "mine\n".to_string(),
            hash: hash_bytes(b"mine\n")
        }
    );
    assert_eq!(fs::read(&path).unwrap(), b"mine\n");
    let list = snapshots::list(&p.root().join(".lazuli"), &id);
    assert_eq!(list.len(), 1);
    assert_eq!(list[0].reason, "outside-conflict");
    let snap = p
        .root()
        .join(".lazuli/snapshots")
        .join(&id)
        .join(&list[0].file);
    assert_eq!(fs::read(snap).unwrap(), b"outside\n");
}

#[test]
fn use_disk_keeps_the_disk_and_snapshots_the_editor_text() {
    let (_d, mut p, id, path, disk_hash) = conflicted();
    let out = p
        .document_resolve(&id, &disk_hash, "mine\n", ResolveChoice::UseDisk)
        .unwrap();
    assert_eq!(
        out,
        ResolveOutcome::Resolved {
            text: "outside\n".to_string(),
            hash: disk_hash.clone()
        }
    );
    assert_eq!(fs::read(&path).unwrap(), b"outside\n");
    assert_eq!(p.document_base_hash(), Some(disk_hash.as_str()));
    let list = snapshots::list(&p.root().join(".lazuli"), &id);
    let snap = p
        .root()
        .join(".lazuli/snapshots")
        .join(&id)
        .join(&list[0].file);
    assert_eq!(fs::read(snap).unwrap(), b"mine\n");
}

#[test]
fn resolve_writes_nothing_when_the_disk_changed_after_the_dialog() {
    let (_d, mut p, id, path, disk_hash) = conflicted();
    fs::write(&path, b"outside again\n").unwrap();
    let out = p
        .document_resolve(&id, &disk_hash, "mine\n", ResolveChoice::KeepMine)
        .unwrap();
    assert_eq!(
        out,
        ResolveOutcome::Conflict {
            disk_text: "outside again\n".to_string(),
            disk_hash: hash_bytes(b"outside again\n")
        }
    );
    assert_eq!(fs::read(&path).unwrap(), b"outside again\n");
    assert!(snapshots::list(&p.root().join(".lazuli"), &id).is_empty());
}

#[test]
fn snapshot_write_stores_the_text_with_the_documents_encoding() {
    let (_d, mut p, id, _) = with_file(b"\xEF\xBB\xBFa\r\n");
    p.document_open(&id).unwrap();
    p.snapshot_write(&id, "typed\nlines\n", SnapshotReason::CloseAnyway)
        .unwrap();
    let list = snapshots::list(&p.root().join(".lazuli"), &id);
    assert_eq!(list[0].reason, "close-anyway");
    let snap = p
        .root()
        .join(".lazuli/snapshots")
        .join(&id)
        .join(&list[0].file);
    assert_eq!(fs::read(snap).unwrap(), b"\xEF\xBB\xBFtyped\r\nlines\r\n");
    assert!(p
        .snapshot_write("nope", "x", SnapshotReason::Deleted)
        .is_err());
}

#[test]
fn recreate_writes_the_base_text_and_reconcile_brings_the_item_back() {
    let (_d, mut p, id, path) = with_file(b"last text\n");
    p.document_open(&id).unwrap();
    fs::remove_file(&path).unwrap();
    p.reconcile().unwrap();
    assert!(p.binder_get().node(&id).is_none());
    let opened = p.document_recreate(&id).unwrap();
    assert_eq!(opened.text, "last text\n");
    assert_eq!(fs::read(&path).unwrap(), b"last text\n");
    p.reconcile().unwrap();
    assert_eq!(p.item_path(&id).unwrap(), "Manuscript/Chapter.md");
    assert_eq!(p.document_base_hash(), Some(opened.hash.as_str()));
}

#[test]
fn snapshot_base_stores_the_open_documents_text_and_needs_an_open_document() {
    let (_d, mut p, id, _) = with_file(b"\xEF\xBB\xBFlast\r\n");
    assert!(p.snapshot_base(&id, SnapshotReason::Deleted).is_err());
    p.document_open(&id).unwrap();
    p.snapshot_base(&id, SnapshotReason::Deleted).unwrap();
    let list = snapshots::list(&p.root().join(".lazuli"), &id);
    assert_eq!(list[0].reason, "deleted");
    let snap = p
        .root()
        .join(".lazuli/snapshots")
        .join(&id)
        .join(&list[0].file);
    assert_eq!(fs::read(snap).unwrap(), b"\xEF\xBB\xBFlast\r\n");
}

#[test]
fn a_save_over_a_file_another_program_has_only_half_written_conflicts() {
    let base = "one\ntwo\nthree\nfour\n";
    for half in [
        "",
        "one\n",
        "one\ntwo\nthr",
        "one\ntwo\nthree\nfo",
        "new\none\ntwo\n",
        "\n\n",
    ] {
        let (_d, mut p, id, path) = with_file(base.as_bytes());
        let opened = p.document_open(&id).unwrap();
        fs::write(&path, half).unwrap();
        let out = p
            .document_save(&id, &opened.hash, "ONE\ntwo\nthree\nfour\n")
            .unwrap();
        assert!(matches!(out, SaveOutcome::Conflict { .. }), "{half:?}");
        assert_eq!(fs::read_to_string(&path).unwrap(), half);
        assert_eq!(p.document_base_hash(), Some(opened.hash.as_str()));
    }
}

#[test]
fn an_outside_append_still_merges_with_an_edit_elsewhere() {
    for (base, disk) in [
        ("one\ntwo\n", "one\ntwo\nthree\n"),
        ("one\ntwo", "one\ntwo\n\nthree"),
    ] {
        let (_d, mut p, id, path) = with_file(base.as_bytes());
        let opened = p.document_open(&id).unwrap();
        fs::write(&path, disk).unwrap();
        let mine = base.replace("one", "ONE");
        let out = p.document_save(&id, &opened.hash, &mine).unwrap();
        assert!(matches!(out, SaveOutcome::Merged { .. }), "{disk:?}");
        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            disk.replace("one", "ONE")
        );
    }
}

#[test]
fn a_blank_line_before_the_cut_does_not_pass_for_the_end() {
    let (_d, mut p, id, path) = with_file(b"one\n\ntwo\n\nthree\n");
    let opened = p.document_open(&id).unwrap();
    fs::write(&path, b"one\n\nnew\n\ntw").unwrap();
    let out = p
        .document_save(&id, &opened.hash, "ONE\n\ntwo\n\nthree\n")
        .unwrap();
    assert!(matches!(out, SaveOutcome::Conflict { .. }));
}
