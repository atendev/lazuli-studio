//! Documents: open, the encoding envelope, save with a base hash, and `save_copy`.
//!
//! The core owns the bytes and the UI only sees text with `\n` line breaks. A Project keeps one open
//! Document, the **base**: the SHA-256 of the file bytes it last read or wrote, and the byte order mark
//! and line ending those bytes had. Rules: `docs/core-architecture.md`, "Encoding envelope" and "Saving".

use crate::binder::Node;
use crate::events::Event;
use crate::index::hash_bytes;
use crate::merge::{merge3, Merge};
use crate::project::Project;
use crate::snapshots::{self, SnapshotReason, Stored};
use crate::{atomic, CoreError};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

/// A file larger than this (16 MB) is not shown and never written.
pub const MAX_BYTES: u64 = 16 * 1024 * 1024;

const BOM: &[u8] = b"\xEF\xBB\xBF";

/// A Document read from disk: its text with `\n` line breaks and the hash of the file bytes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Opened {
    pub text: String,
    pub hash: String,
}

/// What a save did. A conflict is a normal result, not an error.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "result")]
pub enum SaveOutcome {
    /// The disk held the base, so the text was written; `hash` is the new base.
    Saved { hash: String },
    /// Nothing was written because the disk already holds the text; `hash` is the new base.
    Unchanged { hash: String },
    /// The disk changed and the three-way merge was clean, so the merged text was written.
    Merged { text: String, hash: String },
    /// The disk changed and the text could not be merged. Nothing was written.
    Conflict {
        disk_text: String,
        disk_hash: String,
    },
    /// The file is gone.
    Missing,
}

/// Which side of a File changed outside Lazuli dialog wins.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ResolveChoice {
    /// Write the editor text over the disk; the disk text is kept as a snapshot.
    KeepMine,
    /// Take the disk text; the editor text is kept as a snapshot.
    UseDisk,
}

/// What `document_resolve` did.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "result")]
pub enum ResolveOutcome {
    /// The choice was applied; `text` and `hash` are the Document's text and base now.
    Resolved { text: String, hash: String },
    /// The disk changed after the dialog's last hash. Nothing was written.
    Conflict {
        disk_text: String,
        disk_hash: String,
    },
    /// The file is gone.
    Missing,
}

/// The line ending a file uses.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Eol {
    Lf,
    Crlf,
    Cr,
}

impl Eol {
    fn as_str(self) -> &'static str {
        match self {
            Eol::Lf => "\n",
            Eol::Crlf => "\r\n",
            Eol::Cr => "\r",
        }
    }
}

/// How a file's bytes were wrapped around its text, so a save can put it back.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Envelope {
    bom: bool,
    eol: Eol,
}

/// The open Document of a window's Project.
#[derive(Debug, Clone)]
pub(crate) struct OpenDocument {
    id: String,
    hash: String,
    envelope: Envelope,
    /// The text the base hash stands for, the common ancestor of a three-way merge.
    text: String,
}

/// Reads `bytes` as a Document: strips a leading byte order mark, turns every line ending into `\n`
/// and notes which ending to put back. A file with one kind of ending, CRLF or LF, keeps it. Mixed
/// endings (a lone CR counts) are written back with the most common one, LF first on a tie.
fn decode(bytes: &[u8]) -> Result<(String, Envelope), CoreError> {
    if bytes.len() as u64 > MAX_BYTES {
        return Err(CoreError::NotText);
    }
    let (bom, body) = match bytes.strip_prefix(BOM) {
        Some(rest) => (true, rest),
        None => (false, bytes),
    };
    let text = std::str::from_utf8(body).map_err(|_| CoreError::NotText)?;
    let (mut lf, mut crlf, mut cr) = (0usize, 0usize, 0usize);
    let mut chars = body.iter().peekable();
    while let Some(&byte) = chars.next() {
        match byte {
            b'\n' => lf += 1,
            b'\r' => {
                if chars.peek() == Some(&&b'\n') {
                    chars.next();
                    crlf += 1;
                } else {
                    cr += 1;
                }
            }
            _ => {}
        }
    }
    let eol = if lf >= crlf && lf >= cr {
        Eol::Lf
    } else if crlf >= cr {
        Eol::Crlf
    } else {
        Eol::Cr
    };
    let text = if crlf + cr == 0 {
        text.to_string()
    } else {
        text.replace("\r\n", "\n").replace('\r', "\n")
    };
    Ok((text, Envelope { bom, eol }))
}

/// Turns any `\r\n` or lone `\r` in text from the UI into `\n`, as `decode` does, so a save can never
/// write `\r\r\n`.
fn normalise(text: &str) -> String {
    if text.contains('\r') {
        text.replace("\r\n", "\n").replace('\r', "\n")
    } else {
        text.to_string()
    }
}

/// Puts the byte order mark and line ending back on `text`.
fn encode(text: &str, envelope: Envelope) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(text.len() + 3);
    if envelope.bom {
        bytes.extend_from_slice(BOM);
    }
    if envelope.eol == Eol::Lf {
        bytes.extend_from_slice(text.as_bytes());
    } else {
        bytes.extend_from_slice(text.replace('\n', envelope.eol.as_str()).as_bytes());
    }
    bytes
}

fn conflict(disk_text: String, disk_hash: String) -> SaveOutcome {
    SaveOutcome::Conflict {
        disk_text,
        disk_hash,
    }
}

/// Whether `disk` could be a partial write of a file that held `base`. A file that is empty or has
/// lost the base's end may be. It keeps the end if it only added to the base, if its last line with
/// text is the base's, or if only that line was rewritten: the one before it is the same, and the new
/// last line is not the old one cut short.
fn may_be_half_written(base: &str, disk: &str) -> bool {
    fn from_end(text: &str) -> impl Iterator<Item = &str> {
        text.lines().rev().filter(|line| !line.trim().is_empty())
    }
    if disk.is_empty() {
        return true;
    }
    if disk.starts_with(base.trim_end()) {
        return false;
    }
    let (mut base, mut disk) = (from_end(base), from_end(disk));
    match (base.next(), disk.next()) {
        (Some(old), Some(new)) => {
            old != new && (old.starts_with(new) || base.next() != disk.next())
        }
        _ => true,
    }
}

/// Reads a Document file. A file over 16 MB is refused before it is read.
fn read_file(path: &Path) -> Result<Vec<u8>, CoreError> {
    if fs::metadata(path)?.len() > MAX_BYTES {
        return Err(CoreError::NotText);
    }
    Ok(fs::read(path)?)
}

/// A Document file as it is on disk now.
struct Disk {
    bytes: Vec<u8>,
    hash: String,
    text: String,
    envelope: Envelope,
}

/// Reads and decodes the Document file at `path`.
fn read_disk(path: &Path) -> Result<Disk, CoreError> {
    let bytes = read_file(path)?;
    let (text, envelope) = decode(&bytes)?;
    let hash = hash_bytes(&bytes);
    Ok(Disk {
        bytes,
        hash,
        text,
        envelope,
    })
}

/// Writes `text` to `path` atomically in `envelope` and returns the hash of the bytes written. Over
/// 16 MB nothing is written.
fn write_text(path: &Path, text: &str, envelope: Envelope) -> Result<String, CoreError> {
    let bytes = encode(text, envelope);
    if bytes.len() as u64 > MAX_BYTES {
        return Err(CoreError::NotText);
    }
    atomic::write(path, &bytes)?;
    Ok(hash_bytes(&bytes))
}

impl Project {
    /// The path of the open Document `id`; any other id is `NotFound`.
    fn open_for(&self, id: &str) -> Result<PathBuf, CoreError> {
        match &self.document {
            Some(open) if open.id == id => self.document_path(id),
            _ => Err(CoreError::NotFound),
        }
    }

    /// Reads the Document `id`, sets the base from the bytes on disk (also when it is already open or
    /// was cached by the UI) and returns its text and hash.
    ///
    /// A file that is not valid UTF-8, or is over 16 MB, is `NotText` and leaves no open Document.
    pub fn document_open(&mut self, id: &str) -> Result<Opened, CoreError> {
        self.document = None;
        let path = self.document_path(id)?;
        let disk = read_disk(&path)?;
        self.document = Some(OpenDocument {
            id: id.to_string(),
            hash: disk.hash.clone(),
            envelope: disk.envelope,
            text: disk.text.clone(),
        });
        Ok(Opened {
            text: disk.text,
            hash: disk.hash,
        })
    }

    /// Saves `text` for the open Document `id`, whose base the caller says has `base_hash`.
    ///
    /// 1. The file is gone: `Missing`.
    /// 2. The disk hash equals `base_hash`: the text is written atomically and the base moves
    ///    (`Saved`), unless the text is the disk's own text, which writes nothing (`Unchanged`).
    /// 3. The disk already holds the text: the base moves, nothing is written (`Unchanged`).
    /// 4. Otherwise the file changed outside Lazuli. A three-way merge of the base text, the editor text
    ///    and the disk text that is clean is written (`Merged`). Overlapping changes, or a `base_hash` that
    ///    is not the open base, are a `Conflict`, and nothing is written. So is any change in the editor over
    ///    a file that may be half written ([`may_be_half_written`]): another program saving in place may be part
    ///    way through, and a merge would write its partial text.
    ///
    /// A failed write leaves the base and the file as they were.
    pub fn document_save(
        &mut self,
        id: &str,
        base_hash: &str,
        text: &str,
    ) -> Result<SaveOutcome, CoreError> {
        let path = self.open_for(id)?;
        let text = normalise(text);
        let text = text.as_str();
        let disk = match read_disk(&path) {
            Ok(disk) => disk,
            Err(CoreError::NotFound) => return Ok(SaveOutcome::Missing),
            Err(err) => return Err(err),
        };
        let Disk {
            hash: disk_hash,
            text: disk_text,
            envelope,
            ..
        } = disk;
        if disk_text == text {
            self.set_base(id, &disk_hash, envelope, disk_text);
            return Ok(SaveOutcome::Unchanged { hash: disk_hash });
        }
        if disk_hash != base_hash {
            let base_text = match &self.document {
                Some(open) if open.hash == base_hash => open.text.as_str(),
                _ => return Ok(conflict(disk_text, disk_hash)),
            };
            if text != base_text && may_be_half_written(base_text, &disk_text) {
                return Ok(conflict(disk_text, disk_hash));
            }
            let Merge::Clean(merged) = merge3(base_text, text, &disk_text) else {
                return Ok(conflict(disk_text, disk_hash));
            };
            let hash = if merged == disk_text {
                disk_hash
            } else {
                write_text(&path, &merged, envelope)?
            };
            self.set_base(id, &hash, envelope, merged.clone());
            return Ok(SaveOutcome::Merged { text: merged, hash });
        }
        let hash = write_text(&path, text, envelope)?;
        self.set_base(id, &hash, envelope, text.to_string());
        Ok(SaveOutcome::Saved { hash })
    }

    /// Opens `id` like [`Project::document_open`], then makes `base_text` the base: its hash is that of the
    /// bytes `base_text` would be saved as. It lets a caller that kept an older text (the CLI, after an
    /// outside edit) save from that base and get a merge. Returns the base hash.
    pub fn document_open_with_base(
        &mut self,
        id: &str,
        base_text: &str,
    ) -> Result<String, CoreError> {
        self.document_open(id)?;
        let base_text = normalise(base_text);
        let envelope = self
            .document
            .as_ref()
            .map(|d| d.envelope)
            .ok_or(CoreError::NotFound)?;
        let hash = hash_bytes(&encode(&base_text, envelope));
        self.document = Some(OpenDocument {
            id: id.to_string(),
            hash: hash.clone(),
            envelope,
            text: base_text,
        });
        Ok(hash)
    }

    /// Applies the writer's choice in the File changed outside Lazuli dialog, whose last disk hash was
    /// `disk_hash`. If the disk changed since, nothing is written and the newer disk text comes back as a
    /// `Conflict`. Otherwise the losing side is saved as a snapshot (`outside-conflict`) before anything is
    /// overwritten; if that fails, the error comes back and nothing is written.
    pub fn document_resolve(
        &mut self,
        id: &str,
        disk_hash: &str,
        mine_text: &str,
        choice: ResolveChoice,
    ) -> Result<ResolveOutcome, CoreError> {
        let path = self.open_for(id)?;
        let mine = normalise(mine_text);
        let disk = match read_disk(&path) {
            Ok(disk) => disk,
            Err(CoreError::NotFound) => return Ok(ResolveOutcome::Missing),
            Err(err) => return Err(err),
        };
        let Disk {
            bytes: disk_bytes,
            hash: current_hash,
            text: disk_text,
            envelope,
        } = disk;
        if current_hash != disk_hash {
            return Ok(ResolveOutcome::Conflict {
                disk_text,
                disk_hash: current_hash,
            });
        }
        if mine == disk_text {
            self.set_base(id, &current_hash, envelope, disk_text.clone());
            return Ok(ResolveOutcome::Resolved {
                text: disk_text,
                hash: current_hash,
            });
        }
        match choice {
            ResolveChoice::KeepMine => {
                self.snapshot_bytes(id, &disk_bytes, SnapshotReason::OutsideConflict)?;
                let hash = write_text(&path, &mine, envelope)?;
                self.set_base(id, &hash, envelope, mine.clone());
                Ok(ResolveOutcome::Resolved { text: mine, hash })
            }
            ResolveChoice::UseDisk => {
                self.snapshot_bytes(
                    id,
                    &encode(&mine, envelope),
                    SnapshotReason::OutsideConflict,
                )?;
                self.set_base(id, &current_hash, envelope, disk_text.clone());
                Ok(ResolveOutcome::Resolved {
                    text: disk_text,
                    hash: current_hash,
                })
            }
        }
    }

    /// Where snapshots that the Project cannot hold go (the app data `rescue/` folder). The shell sets it.
    pub fn set_rescue_dir(&mut self, dir: Option<PathBuf>) {
        self.rescue_dir = dir;
    }

    /// Writes `text`, which only the UI holds, as a snapshot of Item `id`, in the open Document's byte order
    /// mark and line ending. `id` may be a missing Item. It falls back to the `rescue/` folder.
    pub fn snapshot_write(
        &self,
        id: &str,
        text: &str,
        reason: SnapshotReason,
    ) -> Result<Stored, CoreError> {
        self.check_snapshot_id(id)?;
        let envelope = match &self.document {
            Some(open) if open.id == id => open.envelope,
            _ => Envelope {
                bom: false,
                eol: Eol::Lf,
            },
        };
        self.snapshot_bytes(id, &encode(&normalise(text), envelope), reason)
    }

    /// Writes the open Document's base text as a snapshot, for a file deleted from outside.
    pub fn snapshot_base(&self, id: &str, reason: SnapshotReason) -> Result<Stored, CoreError> {
        self.check_snapshot_id(id)?;
        match &self.document {
            Some(open) if open.id == id => {
                self.snapshot_bytes(id, &encode(&open.text, open.envelope), reason)
            }
            _ => Err(CoreError::NotFound),
        }
    }

    /// Writes the open Document's base text back at the Item's old path, for the missing-Document empty
    /// state. A file that is there again is not overwritten: it is read instead, as an outside edit. A
    /// following reconcile gives the Item its id and place back. Returns the Document's text and hash.
    pub fn document_recreate(&mut self, id: &str) -> Result<Opened, CoreError> {
        let (text, envelope) = match &self.document {
            Some(open) if open.id == id => (open.text.clone(), open.envelope),
            _ => return Err(CoreError::NotFound),
        };
        let relative = match self.binder.missing.iter().find(|m| m.id == id) {
            Some(missing) => missing.path.clone(),
            None => self.item_path(id)?,
        };
        let path = relative
            .split('/')
            .fold(self.root.clone(), |path, part| path.join(part));
        if path.exists() {
            return self.document_open(id);
        }
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let bytes = encode(&text, envelope);
        atomic::write(&path, &bytes)?;
        let hash = hash_bytes(&bytes);
        self.set_base(id, &hash, envelope, text.clone());
        Ok(Opened { text, hash })
    }

    fn check_snapshot_id(&self, id: &str) -> Result<(), CoreError> {
        let known = self.binder.node(id).is_some_and(|n| n.is_document())
            || self.binder.missing.iter().any(|m| m.id == id);
        if known {
            Ok(())
        } else {
            Err(CoreError::NotFound)
        }
    }

    fn snapshot_bytes(
        &self,
        id: &str,
        bytes: &[u8],
        reason: SnapshotReason,
    ) -> Result<Stored, CoreError> {
        snapshots::write(
            &self.lazuli_dir(),
            self.rescue_dir.as_deref(),
            &self.name(),
            id,
            bytes,
            reason,
        )
    }

    /// Closes the open Document, so the next one starts from a fresh base.
    pub fn document_close(&mut self) {
        self.document = None;
    }

    /// The id of the open Document.
    pub fn document_id(&self) -> Option<&str> {
        self.document.as_ref().map(|open| open.id.as_str())
    }

    /// Re-reads the open Document's file and compares its hash with the base. A different hash is a
    /// `document_changed` for the shell to send; a vanished file is `document_missing`; an Item the binder
    /// no longer holds, or no open Document, is `None`. The base does not move, so a dirty editor's save
    /// still merges over it. The watcher calls this, and the shell calls it when a window regains focus.
    pub fn document_recheck(&self) -> Result<Option<Event>, CoreError> {
        let Some(open) = &self.document else {
            return Ok(None);
        };
        let path = match self.document_path(&open.id) {
            Ok(path) => path,
            Err(CoreError::NotFound) => return Ok(None),
            Err(err) => return Err(err),
        };
        let bytes = match read_file(&path) {
            Ok(bytes) => bytes,
            Err(CoreError::NotFound) => {
                return Ok(Some(Event::DocumentMissing {
                    id: open.id.clone(),
                }))
            }
            Err(err) => return Err(err),
        };
        let hash = hash_bytes(&bytes);
        if hash == open.hash {
            return Ok(None);
        }
        let (text, _) = decode(&bytes)?;
        Ok(Some(Event::DocumentChanged {
            id: open.id.clone(),
            text,
            hash,
        }))
    }

    /// The hash of the open Document's base.
    pub fn document_base_hash(&self) -> Option<&str> {
        self.document.as_ref().map(|open| open.hash.as_str())
    }

    /// Writes `text` to `dest`, atomically, for the Save a copy dialog. The open Document's byte order
    /// mark and line ending are used, so the copy matches what a save would have written; with no open
    /// Document it is plain UTF-8 with `\n`. The destination's folder must exist.
    pub fn save_copy(&self, text: &str, dest: &Path) -> Result<(), CoreError> {
        let text = normalise(text);
        let text = text.as_str();
        let envelope = self
            .document
            .as_ref()
            .map(|open| open.envelope)
            .unwrap_or(Envelope {
                bom: false,
                eol: Eol::Lf,
            });
        atomic::write(dest, &encode(text, envelope))
    }

    fn document_path(&self, id: &str) -> Result<PathBuf, CoreError> {
        let node: &Node = self.binder.node(id).ok_or(CoreError::NotFound)?;
        if !node.is_document() {
            return Err(CoreError::NotFound);
        }
        let relative = self.item_path(id)?;
        Ok(relative
            .split('/')
            .fold(self.root.clone(), |path, part| path.join(part)))
    }

    /// Moves the base to the bytes with `hash`, and records the hash in the cache (a cache that fails to
    /// write only costs a later rename match, so its error is dropped).
    fn set_base(&mut self, id: &str, hash: &str, envelope: Envelope, text: String) {
        self.document = Some(OpenDocument {
            id: id.to_string(),
            hash: hash.to_string(),
            envelope,
            text,
        });
        self.bump_rev();
        self.index.set(id, hash.to_string());
        let _ = self.index.save(&self.lazuli_dir());
    }
}
