//! Names of Documents and Folders: blocked names, the clash fold and clash suffixes.
//!
//! Rules are in `docs/project-format.md` (Naming) and `docs/core-architecture.md` (Names and case).
//! They are the same on every OS, so a Project moves safely between Linux, macOS and Windows.

use crate::CoreError;
use unicode_normalization::UnicodeNormalization;

/// Why a name is refused. The inline rename field shows the reason.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum NameProblem {
    #[error("the name is empty")]
    Empty,
    #[error("names can't contain {0:?}")]
    BlockedChar(char),
    #[error("names can't start with a dot")]
    LeadingDot,
    #[error("names can't end with a space")]
    TrailingSpace,
    #[error("names can't end with a period")]
    TrailingPeriod,
    #[error("that is a reserved name on Windows")]
    DeviceName,
    #[error("that name is reserved for the Folder's own text")]
    FolderText,
}

impl From<NameProblem> for CoreError {
    fn from(_: NameProblem) -> Self {
        CoreError::NameBlocked
    }
}

const BLOCKED_CHARS: &str = r#"\/:*?"<>|[]#^"#;

/// The name a new Document starts with.
pub const UNTITLED: &str = "Untitled";

/// The extension of a Document's file.
pub const DOCUMENT_EXT: &str = ".md";

/// The part of `name` before a trailing `.md` (any case), or `None` when it has none. The stem may be empty.
pub fn split_document_ext(name: &str) -> Option<&str> {
    let at = name.len().checked_sub(DOCUMENT_EXT.len())?;
    name.get(at..)?
        .eq_ignore_ascii_case(DOCUMENT_EXT)
        .then(|| &name[..at])
}

/// Whether `name` is a Markdown file name: a non-empty stem and `.md`.
pub fn has_document_ext(name: &str) -> bool {
    split_document_ext(name).is_some_and(|stem| !stem.is_empty())
}

/// `name` without its `.md`, or `name` itself when it has none.
pub fn strip_document_ext(name: &str) -> &str {
    split_document_ext(name)
        .filter(|stem| !stem.is_empty())
        .unwrap_or(name)
}

/// Checks a name on its own: characters, dots, trailing space and period, Windows device names.
///
/// Control characters are refused too, since Windows refuses them. Clashes and Folder-text names need
/// the surrounding Folder, so see [`check_free`], [`check_document_name`] and [`check_folder_rename`].
pub fn check_name(name: &str) -> Result<(), NameProblem> {
    if name.is_empty() {
        return Err(NameProblem::Empty);
    }
    if let Some(ch) = name
        .chars()
        .find(|c| c.is_control() || BLOCKED_CHARS.contains(*c))
    {
        return Err(NameProblem::BlockedChar(ch));
    }
    if name.starts_with('.') {
        return Err(NameProblem::LeadingDot);
    }
    if name.ends_with(' ') {
        return Err(NameProblem::TrailingSpace);
    }
    if name.ends_with('.') {
        return Err(NameProblem::TrailingPeriod);
    }
    if is_device_name(name) {
        return Err(NameProblem::DeviceName);
    }
    Ok(())
}

fn is_device_name(name: &str) -> bool {
    let stem = name
        .split('.')
        .next()
        .unwrap_or(name)
        .trim_end()
        .to_ascii_uppercase();
    match stem.as_str() {
        "CON" | "PRN" | "AUX" | "NUL" => true,
        _ => {
            let digit = |rest: &str| matches!(rest.as_bytes(), [b'1'..=b'9']);
            stem.strip_prefix("COM").is_some_and(digit)
                || stem.strip_prefix("LPT").is_some_and(digit)
        }
    }
}

/// The key two names are compared by: Unicode NFC plus case fold. Equal keys clash.
pub fn fold(name: &str) -> String {
    // Upper then lower folds `ß` with `SS`, and uses the Unicode tables built into Rust's standard
    // library, which cover newer cased letters that the separate case-folding crates lag behind on.
    // One pass is not always stable (`ẞ` lowercases to `ß`, which folds to `ss`), so repeat until it is.
    let mut key: String = name.nfc().collect();
    loop {
        let decomposed: String = key.nfd().collect();
        let next: String = decomposed.to_uppercase().to_lowercase().nfc().collect();
        if next == key {
            return key;
        }
        key = next;
    }
}

/// Whether two names are the same name once case and normalization are ignored.
pub fn clashes(a: &str, b: &str) -> bool {
    fold(a) == fold(b)
}

/// The first of `existing` that `name` clashes with. Pass every sibling, including files on disk that
/// are not Items.
pub fn find_clash<'a>(name: &str, existing: impl IntoIterator<Item = &'a str>) -> Option<&'a str> {
    let key = fold(name);
    existing.into_iter().find(|other| fold(other) == key)
}

/// `NameTaken` when `name` clashes with any of `existing`.
pub fn check_free<'a>(
    name: &str,
    existing: impl IntoIterator<Item = &'a str>,
) -> Result<(), CoreError> {
    match find_clash(name, existing) {
        Some(_) => Err(CoreError::NameTaken),
        None => Ok(()),
    }
}

/// Checks a Document's name. `parent_folder` is the name of the Folder it sits in, or `None` at the top
/// level and directly inside a section folder, which has no text.
pub fn check_document_name(name: &str, parent_folder: Option<&str>) -> Result<(), NameProblem> {
    check_name(name)?;
    match parent_folder {
        Some(folder) if clashes(name, folder) => Err(NameProblem::FolderText),
        _ => Ok(()),
    }
}

/// Checks a Folder's new name against the Documents inside it (`Part 1/Part 1.md` is the Folder's text).
pub fn check_folder_rename<'a>(
    new_name: &str,
    child_documents: impl IntoIterator<Item = &'a str>,
) -> Result<(), NameProblem> {
    check_name(new_name)?;
    match find_clash(new_name, child_documents) {
        Some(_) => Err(NameProblem::FolderText),
        None => Ok(()),
    }
}

/// `base`, or `base 2`, `base 3`… , the first that clashes with none of `existing`.
pub fn unique_name<'a>(base: &str, existing: impl IntoIterator<Item = &'a str>) -> String {
    let keys: Vec<String> = existing.into_iter().map(fold).collect();
    let taken = |candidate: &str| keys.contains(&fold(candidate));
    if !taken(base) {
        return base.to_string();
    }
    (2u64..)
        .map(|n| format!("{base} {n}"))
        .find(|candidate| !taken(candidate))
        .expect("an unbounded counter always finds a free name")
}

/// The name for a new Document: `Untitled`, then `Untitled 2`, `Untitled 3`…
pub fn untitled<'a>(existing: impl IntoIterator<Item = &'a str>) -> String {
    unique_name(UNTITLED, existing)
}
