//! The shared link fixtures in `fixtures/links/`: resolution and rewrite cases.

use lazuli_core::links::{find_links, rewrite_links, LinkIndex, Resolution};
use serde_json::Value;
use std::fs;
use std::path::PathBuf;

fn dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/links")
}

fn strings(v: &Value) -> Vec<String> {
    v.as_array()
        .unwrap()
        .iter()
        .map(|s| s.as_str().unwrap().to_string())
        .collect()
}

#[test]
fn every_resolution_case_resolves_as_recorded() {
    let cases: Value =
        serde_json::from_slice(&fs::read(dir().join("resolution.json")).unwrap()).unwrap();
    for case in cases.as_array().unwrap() {
        let docs = strings(&case["docs"]);
        let index = LinkIndex::new(&docs);
        for link in case["links"].as_array().unwrap() {
            let text = link["link"].as_str().unwrap();
            let expected = match link["resolves"].as_str() {
                None => Resolution::Missing,
                Some(path) => Resolution::Found {
                    doc: docs.iter().position(|d| d == path).unwrap(),
                    ambiguous: link["ambiguous"].as_bool().unwrap(),
                },
            };
            assert_eq!(
                index.resolve(text),
                expected,
                "{}: [[{text}]]",
                case["name"].as_str().unwrap()
            );
        }
    }
}

#[test]
fn every_rewrite_case_produces_the_expected_bytes() {
    let mut seen = 0;
    for entry in fs::read_dir(dir().join("rewrite")).unwrap().flatten() {
        let case = entry.path();
        let spec: Value =
            serde_json::from_slice(&fs::read(case.join("case.json")).unwrap()).unwrap();
        let moves = spec["docs"].as_array().unwrap();
        let from: Vec<String> = moves
            .iter()
            .map(|m| m["from"].as_str().unwrap().to_string())
            .collect();
        let to: Vec<String> = moves
            .iter()
            .map(|m| m["to"].as_str().unwrap().to_string())
            .collect();
        let input = fs::read_to_string(case.join("input.md")).unwrap();
        let expected = fs::read_to_string(case.join("expected.md")).unwrap();
        let got = rewrite_links(&input, &LinkIndex::new(&from), &LinkIndex::new(&to))
            .unwrap_or_else(|| input.clone());
        assert_eq!(
            got,
            expected,
            "case {}",
            entry.file_name().to_string_lossy()
        );
        // Running the same change on its own output changes nothing more only when the output no longer
        // points at the old names; the journal relies on the hash check for that, not on this.
        assert!(!find_links(&input).is_empty());
        seen += 1;
    }
    assert!(seen >= 6);
}
