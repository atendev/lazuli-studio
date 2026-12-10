//! The hash cache, `.lazuli/index.json`.
//!
//! It maps an Item id to the SHA-256 of the file bytes Lazuli last read or wrote, so a rename made while
//! Lazuli was closed can be recognised. It is a cache: a missing or damaged file is rebuilt from the
//! files, and only rename matching for that open is lost. Format: `docs/project-format.md`.

use crate::binder::{Binder, Node, Section};
use crate::{atomic, CoreError};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

const INDEX_FILE: &str = "index.json";

/// The SHA-256 of `bytes` as lowercase hex, the same hash the core keeps as a Document's base.
pub fn hash_bytes(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

/// Item id to the hash of that Item's file bytes. Keys are written in id order so diffs stay small.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Index {
    hashes: BTreeMap<String, String>,
}

impl Index {
    /// Reads `<lazuli_dir>/index.json`. `None` when it is missing or damaged, so the caller rebuilds.
    pub fn load(lazuli_dir: &Path) -> Option<Index> {
        let bytes = fs::read(lazuli_dir.join(INDEX_FILE)).ok()?;
        let hashes: BTreeMap<String, String> = serde_json::from_slice(&bytes).ok()?;
        Some(Index { hashes })
    }

    /// Hashes every file Item of `binder` that exists under `root`. Folders and missing files are left out.
    pub fn rebuild(root: &Path, binder: &Binder) -> Index {
        fn walk(dir: &Path, list: &[Node], index: &mut Index) {
            for node in list {
                let path = dir.join(&node.name);
                match &node.children {
                    Some(children) => walk(&path, children, index),
                    None => {
                        if let Ok(bytes) = fs::read(&path) {
                            index.set(&node.id, hash_bytes(&bytes));
                        }
                    }
                }
            }
        }
        let mut index = Index::default();
        for section in [Section::Manuscript, Section::Research, Section::Trash] {
            walk(
                &root.join(section.dir_name()),
                binder.list(section),
                &mut index,
            );
        }
        index
    }

    /// The hash recorded for `id`.
    pub fn get(&self, id: &str) -> Option<&str> {
        self.hashes.get(id).map(String::as_str)
    }

    /// Whether some id has a hash here that differs from the one in `disk`, which holds what the files
    /// hold now. An id `disk` lacks (its file is gone) or this index lacks (not recorded yet) is no
    /// disagreement.
    pub(crate) fn disagrees_with(&self, disk: &Index) -> bool {
        disk.hashes
            .iter()
            .any(|(id, now)| self.hashes.get(id).is_some_and(|known| known != now))
    }

    /// Records `hash` for `id`.
    pub fn set(&mut self, id: &str, hash: String) {
        self.hashes.insert(id.to_string(), hash);
    }

    /// Forgets `id`.
    pub fn remove(&mut self, id: &str) {
        self.hashes.remove(id);
    }

    /// Writes `<lazuli_dir>/index.json` atomically, pretty-printed with a final newline.
    pub fn save(&self, lazuli_dir: &Path) -> Result<(), CoreError> {
        let mut text = serde_json::to_string_pretty(&self.hashes).map_err(|e| CoreError::Io {
            message: e.to_string(),
        })?;
        text.push('\n');
        atomic::write(&lazuli_dir.join(INDEX_FILE), text.as_bytes())
    }
}
