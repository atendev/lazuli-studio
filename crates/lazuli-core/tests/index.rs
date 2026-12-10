use lazuli_core::binder::{ItemKind, Parent, Section};
use lazuli_core::index::{hash_bytes, Index};
use lazuli_core::project::{OpenOutcome, Registry};
use std::fs;

const MS: Parent = Parent::Section(Section::Manuscript);
const EMPTY_SHA256: &str = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

#[test]
fn hash_is_lowercase_hex_sha256() {
    assert_eq!(hash_bytes(b""), EMPTY_SHA256);
    assert_eq!(
        hash_bytes(b"abc"),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
}

#[test]
fn a_new_document_is_indexed_with_the_hash_of_its_empty_file() {
    let dir = tempfile::tempdir().unwrap();
    let mut p = Registry::default().create(dir.path(), "Novel").unwrap();
    let a = p
        .item_create(&MS, None, ItemKind::Document, Some("A"))
        .unwrap();
    let text = fs::read_to_string(p.root().join(".lazuli/index.json")).unwrap();
    let map: serde_json::Value = serde_json::from_str(&text).unwrap();
    assert_eq!(map[&a.id], EMPTY_SHA256);
    assert!(text.ends_with('\n'));
}

#[test]
fn a_missing_or_damaged_index_is_rebuilt_from_the_files() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Novel");
    let (a_id, b_id) = {
        let mut p = Registry::default().create(dir.path(), "Novel").unwrap();
        let a = p
            .item_create(&MS, None, ItemKind::Document, Some("A"))
            .unwrap();
        let b = p
            .item_create(&MS, None, ItemKind::Document, Some("B"))
            .unwrap();
        (a.id, b.id)
    };
    fs::write(path.join("Manuscript/A.md"), "hello").unwrap();
    for damage in [None, Some("{ not json")] {
        match damage {
            None => fs::remove_file(path.join(".lazuli/index.json")).unwrap(),
            Some(text) => fs::write(path.join(".lazuli/index.json"), text).unwrap(),
        }
        let mut p = match Registry::default().open(&path).unwrap() {
            OpenOutcome::Opened(p) => *p,
            _ => unreachable!(),
        };
        p.item_create(
            &MS,
            None,
            ItemKind::Document,
            Some(&format!("C{}", damage.is_some())),
        )
        .unwrap();
        let map: serde_json::Value =
            serde_json::from_slice(&fs::read(path.join(".lazuli/index.json")).unwrap()).unwrap();
        assert_eq!(map[&a_id], hash_bytes(b"hello"));
        assert_eq!(map[&b_id], EMPTY_SHA256);
    }
}

#[test]
fn index_set_get_remove_and_save() {
    let dir = tempfile::tempdir().unwrap();
    let mut index = Index::default();
    index.set("A", hash_bytes(b"x"));
    assert_eq!(index.get("A"), Some(hash_bytes(b"x").as_str()));
    index.save(dir.path()).unwrap();
    let again = Index::load(dir.path()).unwrap();
    assert_eq!(again, index);
    index.remove("A");
    assert_eq!(index.get("A"), None);
    assert!(Index::load(&dir.path().join("nope")).is_none());
}
