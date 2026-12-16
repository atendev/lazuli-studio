//! The rename journal, `.lazuli/rename-journal.json`, and the link rewrites it makes safe.
//!
//! A rename, move or Trash clash rename that changes where Documents live also rewrites the links to
//! them (`docs/core-architecture.md`, "Rename, move and trash with link rewrites"). Order, with the
//! Project lock held by the caller:
//!
//! 1. [`Project::begin_rewrite`] works out which Documents need new text and writes the journal: the
//!    old and new path of the item, every Document's old and new path, and for each Document to
//!    rewrite its hash before and after.
//! 2. The caller renames on disk and writes `binder.json`.
//! 3. [`Project::finish_rewrite`] rewrites each Document atomically and drops it from the journal. A
//!    Document whose hash is already the "after" hash is skipped, so a re-run never rewrites twice. A
//!    Document that fails stays in the journal and is reported; the rest go on.
//! 4. The journal is deleted once it is empty.
//!
//! [`Project::recover_journal`] runs when a Project opens, before reconcile, and finishes a journal a
//! crash or a failure left behind.

use crate::binder::{Node, Section};
use crate::index::hash_bytes;
use crate::links::{rewrite_links, LinkIndex};
use crate::project::Project;
use crate::{atomic, CoreError};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

pub const JOURNAL_FILE: &str = "rename-journal.json";
const DAMAGED_FILE: &str = "rename-journal.damaged.json";
const TEMP_PREFIX: &str = ".lazuli-rename-";
const SAVE_EVERY: usize = 32;

/// A point in a change where a test can stop the process, to check that a crash there is recovered.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RewriteStage {
    /// The disk rename and `binder.json` are written; no link has been rewritten.
    AfterRename,
    /// This many Documents have been rewritten in the current run of the journal.
    AfterRewrites(usize),
}

/// Called at each [`RewriteStage`]. Set with [`Project::set_rewrite_probe`].
pub(crate) struct RewriteProbe(Box<dyn Fn(RewriteStage) + Send + Sync>);

impl std::fmt::Debug for RewriteProbe {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("RewriteProbe")
    }
}

/// A Document's path before and after the change, Project-relative with `/` separators.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DocMove {
    pub from: String,
    pub to: String,
}

/// A Document still to rewrite. `path` is where it lives after the change.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Pending {
    pub path: String,
    pub from_hash: String,
    pub to_hash: String,
}

/// The file on disk.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Journal {
    pub version: u32,
    /// `rename`, `move`, `trash` or `put_back`.
    pub op: String,
    /// The item's path before and after, Project-relative.
    pub from: String,
    pub to: String,
    pub docs: Vec<DocMove>,
    pub pending: Vec<Pending>,
}

/// A Document that could not be rewritten.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LinkFailure {
    pub path: String,
    pub error: CoreError,
}

/// What the last rewrite (or recovery) did.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct LinkReport {
    /// Documents whose links were rewritten.
    pub rewritten: usize,
    /// Documents left in the journal.
    pub failed: Vec<LinkFailure>,
    /// A journal from an earlier run was finished or dropped when the Project opened.
    pub recovered: bool,
}

impl Journal {
    fn path(lazuli_dir: &Path) -> std::path::PathBuf {
        lazuli_dir.join(JOURNAL_FILE)
    }

    /// Reads the journal. `Ok(None)` when there is none; `Err(Damaged)` when it cannot be parsed.
    pub fn load(lazuli_dir: &Path) -> Result<Option<Journal>, CoreError> {
        let bytes = match fs::read(Self::path(lazuli_dir)) {
            Ok(bytes) => bytes,
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(err) => return Err(err.into()),
        };
        serde_json::from_slice(&bytes)
            .map(Some)
            .map_err(|_| CoreError::Damaged)
    }

    pub fn save(&self, lazuli_dir: &Path) -> Result<(), CoreError> {
        let mut text = serde_json::to_string_pretty(self).map_err(|e| CoreError::Io {
            message: e.to_string(),
        })?;
        text.push('\n');
        atomic::write(&Self::path(lazuli_dir), text.as_bytes())
    }

    pub fn remove(lazuli_dir: &Path) {
        let _ = fs::remove_file(Self::path(lazuli_dir));
    }
}

/// Where `path` goes when the item at `from` moves to `to`.
fn moved(path: &str, from: &str, to: &str) -> String {
    if path == from {
        to.to_string()
    } else if let Some(rest) = path.strip_prefix(from).and_then(|r| r.strip_prefix('/')) {
        format!("{to}/{rest}")
    } else {
        path.to_string()
    }
}

fn collect_documents(prefix: &str, nodes: &[Node], out: &mut Vec<(String, String)>) {
    for node in nodes {
        let path = format!("{prefix}/{}", node.name);
        match &node.children {
            Some(children) => collect_documents(&path, children, out),
            None if node.is_document() => out.push((node.id.clone(), path)),
            None => {}
        }
    }
}

fn exact_exists(path: &Path) -> bool {
    let (Some(dir), Some(name)) = (path.parent(), path.file_name()) else {
        return false;
    };
    fs::read_dir(dir)
        .map(|entries| entries.flatten().any(|e| e.file_name() == name))
        .unwrap_or(false)
}

impl Project {
    /// What the last rename, move, trash, put back or recovery did to links.
    pub fn link_report(&self) -> &LinkReport {
        &self.link_report
    }

    /// Calls `probe` at each stage of a change. A test seam: the CLI uses it to stop mid-change.
    pub fn set_rewrite_probe(&mut self, probe: impl Fn(RewriteStage) + Send + Sync + 'static) {
        self.rewrite_probe = Some(RewriteProbe(Box::new(probe)));
    }

    fn probe(&self, stage: RewriteStage) {
        if let Some(probe) = &self.rewrite_probe {
            (probe.0)(stage);
        }
    }

    /// Every Document in the tree, in tree order: its id and Project-relative path.
    fn documents(&self) -> Vec<(String, String)> {
        let mut out = Vec::new();
        for section in [Section::Manuscript, Section::Research, Section::Trash] {
            collect_documents(section.dir_name(), self.binder.list(section), &mut out);
        }
        out
    }

    /// Step 1: works out which Documents need new text and writes the journal. `None` when no Document
    /// needs one. The caller must then change the disk and call [`Project::finish_rewrite`], or call
    /// [`Project::abort_rewrite`] if the change failed.
    pub(crate) fn begin_rewrite(
        &mut self,
        op: &str,
        from: &str,
        to: &str,
    ) -> Result<Option<Journal>, CoreError> {
        self.link_report = LinkReport::default();
        self.settle_leftover_journal()?;
        if from == to {
            return Ok(None);
        }
        let docs: Vec<DocMove> = self
            .documents()
            .into_iter()
            .map(|(_, path)| DocMove {
                to: moved(&path, from, to),
                from: path,
            })
            .collect();
        let old = LinkIndex::new(&docs.iter().map(|d| d.from.clone()).collect::<Vec<_>>());
        let new = LinkIndex::new(&docs.iter().map(|d| d.to.clone()).collect::<Vec<_>>());
        let mut pending = Vec::new();
        for doc in &docs {
            let Ok(bytes) = fs::read(self.root.join(&doc.from)) else {
                continue;
            };
            let Ok(text) = std::str::from_utf8(&bytes) else {
                continue;
            };
            if let Some(rewritten) = rewrite_links(text, &old, &new) {
                pending.push(Pending {
                    path: doc.to.clone(),
                    from_hash: hash_bytes(&bytes),
                    to_hash: hash_bytes(rewritten.as_bytes()),
                });
            }
        }
        if pending.is_empty() {
            return Ok(None);
        }
        let journal = Journal {
            version: 1,
            op: op.to_string(),
            from: from.to_string(),
            to: to.to_string(),
            docs,
            pending,
        };
        journal.save(&self.lazuli_dir())?;
        Ok(Some(journal))
    }

    /// The change failed and nothing moved: drop the journal.
    pub(crate) fn abort_rewrite(&mut self, journal: Option<Journal>) {
        if journal.is_some() {
            Journal::remove(&self.lazuli_dir());
        }
    }

    /// Steps 3 and 4, after the disk rename and `binder.json` are written.
    pub(crate) fn finish_rewrite(&mut self, journal: Option<Journal>) {
        let Some(journal) = journal else { return };
        self.probe(RewriteStage::AfterRename);
        self.run_journal(journal);
    }

    /// A journal still on disk when a new change starts: finish it, and refuse the change if it cannot be.
    fn settle_leftover_journal(&mut self) -> Result<(), CoreError> {
        let Some(journal) = Journal::load(&self.lazuli_dir())? else {
            return Ok(());
        };
        self.run_journal(journal);
        if Journal::load(&self.lazuli_dir())?.is_some() {
            return Err(CoreError::Io {
                message: "an earlier rename still has links to rewrite".to_string(),
            });
        }
        Ok(())
    }

    /// Finishes a journal left by a crash or a failure. Runs when a Project opens, before reconcile.
    pub(crate) fn recover_journal(&mut self) {
        let dir = self.lazuli_dir();
        let journal = match Journal::load(&dir) {
            Ok(None) => return,
            Ok(Some(journal)) => journal,
            Err(error) => {
                let _ = fs::rename(dir.join(JOURNAL_FILE), dir.join(DAMAGED_FILE));
                self.link_report = LinkReport {
                    recovered: true,
                    failed: vec![LinkFailure {
                        path: JOURNAL_FILE.to_string(),
                        error,
                    }],
                    ..LinkReport::default()
                };
                return;
            }
        };
        if !self.rename_happened(&journal) {
            Journal::remove(&dir);
            self.link_report = LinkReport {
                recovered: true,
                ..LinkReport::default()
            };
            return;
        }
        self.run_journal(journal);
        self.link_report.recovered = true;
    }

    /// Whether step 2 of the change got done: the item is at its new path. A case-only rename that was
    /// stopped between its two renames is finished here.
    fn rename_happened(&self, journal: &Journal) -> bool {
        let to = self.root.join(&journal.to);
        if exact_exists(&to) {
            return true;
        }
        let Some(dir) = to.parent() else { return false };
        let temps: Vec<_> = fs::read_dir(dir)
            .map(|entries| {
                entries
                    .flatten()
                    .filter(|e| e.file_name().to_string_lossy().starts_with(TEMP_PREFIX))
                    .collect()
            })
            .unwrap_or_default();
        if let [temp] = temps.as_slice() {
            if !exact_exists(&self.root.join(&journal.from)) && fs::rename(temp.path(), &to).is_ok()
            {
                return true;
            }
        }
        false
    }

    fn run_journal(&mut self, mut journal: Journal) {
        let dir = self.lazuli_dir();
        let old = LinkIndex::new(
            &journal
                .docs
                .iter()
                .map(|d| d.from.clone())
                .collect::<Vec<_>>(),
        );
        let new = LinkIndex::new(
            &journal
                .docs
                .iter()
                .map(|d| d.to.clone())
                .collect::<Vec<_>>(),
        );
        let mut report = LinkReport::default();
        let mut kept = Vec::new();
        let mut since_save = 0;
        let queue = std::mem::take(&mut journal.pending);
        for (n, entry) in queue.iter().enumerate() {
            match self.rewrite_one(entry, &old, &new) {
                Ok(true) => {
                    report.rewritten += 1;
                    self.probe(RewriteStage::AfterRewrites(report.rewritten));
                }
                Ok(false) => {}
                Err(error) => {
                    report.failed.push(LinkFailure {
                        path: entry.path.clone(),
                        error,
                    });
                    kept.push(entry.clone());
                }
            }
            since_save += 1;
            if since_save == SAVE_EVERY && n + 1 < queue.len() {
                since_save = 0;
                let mut partial = journal.clone();
                partial.pending = kept.iter().chain(&queue[n + 1..]).cloned().collect();
                let _ = partial.save(&dir);
            }
        }
        journal.pending = kept;
        if journal.pending.is_empty() {
            Journal::remove(&dir);
        } else {
            let _ = journal.save(&dir);
        }
        self.link_report = report;
    }

    /// Rewrites one Document. `Ok(true)` when it wrote, `Ok(false)` when there was nothing to do.
    fn rewrite_one(
        &self,
        entry: &Pending,
        old: &LinkIndex,
        new: &LinkIndex,
    ) -> Result<bool, CoreError> {
        let path = self.root.join(&entry.path);
        let bytes = match fs::read(&path) {
            Ok(bytes) => bytes,
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(false),
            Err(err) => return Err(err.into()),
        };
        let hash = hash_bytes(&bytes);
        if hash == entry.to_hash {
            return Ok(false);
        }
        let text = std::str::from_utf8(&bytes).map_err(|_| CoreError::NotText)?;
        let Some(rewritten) = rewrite_links(text, old, new) else {
            return Ok(false);
        };
        if hash_bytes(&fs::read(&path)?) != hash {
            return Err(CoreError::Io {
                message: "the Document changed while its links were rewritten".to_string(),
            });
        }
        atomic::write(&path, rewritten.as_bytes())?;
        Ok(true)
    }
}
