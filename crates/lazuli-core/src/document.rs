//! Documents: open, the encoding envelope, save with a base hash, and `save_copy`.
//!
//! The core owns the bytes and the UI only sees text with `\n` line breaks. A Project keeps one open
//! Document, the **base**: the SHA-256 of the file bytes it last read or wrote, and the byte order mark
//! and line ending those bytes had. Rules: `docs/core-architecture.md`, "Encoding envelope" and "Saving".

use crate::binder::Node;
use crate::index::hash_bytes;
use crate::project::Project;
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
    /// Not produced until the `merge` module lands.
    Merged { text: String, hash: String },
    /// The disk changed and the text could not be merged. Nothing was written.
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

/// Reads a Document file. A file over 16 MB is refused before it is read.
fn read_file(path: &Path) -> Result<Vec<u8>, CoreError> {
    if fs::metadata(path)?.len() > MAX_BYTES {
        return Err(CoreError::NotText);
    }
    Ok(fs::read(path)?)
}

impl Project {
    /// Reads the Document `id`, sets the base from the bytes on disk (also when it is already open or
    /// was cached by the UI) and returns its text and hash.
    ///
    /// A file that is not valid UTF-8, or is over 16 MB, is `NotText` and leaves no open Document.
    pub fn document_open(&mut self, id: &str) -> Result<Opened, CoreError> {
        self.document = None;
        let path = self.document_path(id)?;
        let bytes = read_file(&path)?;
        let (text, envelope) = decode(&bytes)?;
        let hash = hash_bytes(&bytes);
        self.document = Some(OpenDocument {
            id: id.to_string(),
            hash: hash.clone(),
            envelope,
        });
        Ok(Opened { text, hash })
    }

    /// Saves `text` for the open Document `id`, whose base the caller says has `base_hash`.
    ///
    /// 1. The file is gone: `Missing`.
    /// 2. The disk hash equals `base_hash`: the text is written atomically and the base moves
    ///    (`Saved`), unless the text is the disk's own text, which writes nothing (`Unchanged`).
    /// 3. The disk already holds the text: the base moves, nothing is written (`Unchanged`).
    /// 4. Otherwise the file changed outside Lazuli. The merge arrives with the `merge` module, so
    ///    for now this is a `Conflict`. Nothing is written.
    ///
    /// A failed write leaves the base and the file as they were.
    pub fn document_save(
        &mut self,
        id: &str,
        base_hash: &str,
        text: &str,
    ) -> Result<SaveOutcome, CoreError> {
        match &self.document {
            Some(open) if open.id == id => {}
            _ => return Err(CoreError::NotFound),
        }
        let text = normalise(text);
        let text = text.as_str();
        let path = self.document_path(id)?;
        let disk = match read_file(&path) {
            Ok(bytes) => bytes,
            Err(CoreError::NotFound) => return Ok(SaveOutcome::Missing),
            Err(err) => return Err(err),
        };
        let disk_hash = hash_bytes(&disk);
        let (disk_text, envelope) = decode(&disk)?;
        if disk_text == text {
            self.set_base(id, &disk_hash, envelope);
            return Ok(SaveOutcome::Unchanged { hash: disk_hash });
        }
        if disk_hash != base_hash {
            return Ok(SaveOutcome::Conflict {
                disk_text,
                disk_hash,
            });
        }
        let bytes = encode(text, envelope);
        if bytes.len() as u64 > MAX_BYTES {
            return Err(CoreError::NotText);
        }
        atomic::write(&path, &bytes)?;
        let hash = hash_bytes(&bytes);
        self.set_base(id, &hash, envelope);
        Ok(SaveOutcome::Saved { hash })
    }

    /// Closes the open Document, so the next one starts from a fresh base.
    pub fn document_close(&mut self) {
        self.document = None;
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
    fn set_base(&mut self, id: &str, hash: &str, envelope: Envelope) {
        self.document = Some(OpenDocument {
            id: id.to_string(),
            hash: hash.to_string(),
            envelope,
        });
        self.index.set(id, hash.to_string());
        let _ = self.index.save(&self.lazuli_dir());
    }
}
