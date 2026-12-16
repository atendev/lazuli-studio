//! The Binder: the tree in `.lazuli/binder.json`, Item ids, and the actions that change it.
//!
//! Files are the truth for what exists and `binder.json` is the truth for order and ids
//! (`docs/project-format.md`). Every action here checks first, changes the disk, then writes
//! `binder.json`. A refused action changes nothing. If `binder.json` cannot be written, the disk and
//! the in-memory tree go back to what they were; Empty Trash is the one exception, because the system
//! trash cannot give files back (see [`Project::trash_empty`]).
//!
//! Names. A Document's *title* has no extension and its file name ends in `.md`; `item_create` and
//! `item_rename` take the title. A Folder, an image, a PDF or any other file is named by its file name.
//! Rename, move, Trash and put back also rewrite the links to the Documents they move (`journal`).

mod trash;
mod tree;

pub use trash::{DirTrash, SystemTrash, Trasher};
pub use tree::{Binder, ItemKind, Loc, MissingItem, Node, Origin, Parent, Section};

use self::tree::Dest;
use crate::index::{hash_bytes, Index};
use crate::names::{strip_document_ext, DOCUMENT_EXT};
use crate::project::{Project, BINDER_FILE};
use crate::{atomic, names, CoreError};
use serde_json::Map;
use std::fs;
use std::path::{Path, PathBuf};

const FOLDER_UNTITLED: &str = "Untitled Folder";

impl Project {
    /// The whole tree, for the UI.
    pub fn binder_get(&self) -> Binder {
        self.binder.clone()
    }

    /// The id of the Item named by `id:<ULID>` or by its Project-relative path
    /// (`Manuscript/Part 1/Chapter 1.md`; a Document's `.md` may be left off).
    pub fn resolve_item(&self, spec: &str) -> Result<String, CoreError> {
        match self.lookup(spec)? {
            (_, Some(id)) => Ok(id),
            (_, None) => Err(CoreError::NotFound),
        }
    }

    /// A destination named by a section folder (`Manuscript`), a Folder path, or `id:<ULID>`.
    pub fn resolve_parent(&self, spec: &str) -> Result<Parent, CoreError> {
        match self.lookup(spec)? {
            (_, Some(id)) => Ok(Parent::Item(id)),
            (section, None) => Ok(Parent::Section(section)),
        }
    }

    /// The Project-relative path of an Item, with `/` separators.
    pub fn item_path(&self, id: &str) -> Result<String, CoreError> {
        let loc = self.binder.locate(id).ok_or(CoreError::NotFound)?;
        let node = self.binder.node(id).ok_or(CoreError::NotFound)?;
        let mut parts = vec![loc.section.dir_name().to_string()];
        parts.extend(loc.ancestors.iter().map(|(_, name)| name.clone()));
        parts.push(node.name.clone());
        Ok(parts.join("/"))
    }

    /// Makes a Document or a Folder inside `parent` at `index` (`None` for the end).
    ///
    /// `name` is a Document's title or a Folder's name. Without one, a Document is `Untitled`, then
    /// `Untitled 2`…, and a Folder is `Untitled Folder`, then `Untitled Folder 2`…
    pub fn item_create(
        &mut self,
        parent: &Parent,
        index: Option<usize>,
        kind: ItemKind,
        name: Option<&str>,
    ) -> Result<Node, CoreError> {
        let dest = self.dest(parent)?;
        let siblings = self.sibling_names(&dest, None);
        let is_doc = kind == ItemKind::Document;
        let ext = if is_doc { DOCUMENT_EXT } else { "" };
        let file_name = match name {
            Some(title) => {
                if is_doc {
                    names::check_document_name(title, dest.folder_title())?;
                } else {
                    names::check_name(title)?;
                }
                let file_name = format!("{title}{ext}");
                names::check_free(&file_name, siblings.iter().map(String::as_str))?;
                file_name
            }
            None => {
                let base = if is_doc {
                    names::UNTITLED
                } else {
                    FOLDER_UNTITLED
                };
                free_file_name(base, ext, &siblings, dest.folder_title(), is_doc)
            }
        };

        let path = self.dest_dir(&dest).join(&file_name);
        if is_doc {
            create_empty_file(&path)?;
        } else {
            fs::create_dir(&path).map_err(|err| match err.kind() {
                std::io::ErrorKind::AlreadyExists => CoreError::NameTaken,
                _ => err.into(),
            })?;
        }

        let before = self.snapshot();
        let node = Node {
            id: self.new_id(),
            name: file_name,
            children: (!is_doc).then(Vec::new),
            origin: None,
            extra: Map::new(),
        };
        if is_doc {
            self.index.set(&node.id, hash_bytes(b""));
        }
        self.binder
            .insert(dest.section, dest.parent_id(), index, node.clone());
        self.commit(before, || {
            let _ = if is_doc {
                fs::remove_file(&path)
            } else {
                fs::remove_dir(&path)
            };
        })?;
        Ok(node)
    }

    /// Renames a live Item. `name` is a Document's title, or the full name of anything else.
    pub fn item_rename(&mut self, id: &str, name: &str) -> Result<(), CoreError> {
        let loc = self.live_loc(id)?;
        let node = self.live_node(id)?;
        let dest = loc.dest();
        let new_file = if node.is_document() {
            format!("{name}{DOCUMENT_EXT}")
        } else {
            name.to_string()
        };
        if node.is_document() {
            names::check_document_name(name, dest.folder_title())?;
        } else if let Some(children) = &node.children {
            let child_docs: Vec<&str> = children
                .iter()
                .filter(|c| c.is_document())
                .map(|c| strip_document_ext(&c.name))
                .collect();
            names::check_folder_rename(name, child_docs)?;
        } else {
            names::check_name(name)?;
        }
        if new_file == node.name {
            return Ok(());
        }
        let siblings = self.sibling_names(&dest, Some(&node.name));
        names::check_free(&new_file, siblings.iter().map(String::as_str))?;

        let dir = self.dest_dir(&dest);
        let old_path = dir.join(&node.name);
        let new_path = dir.join(&new_file);

        // A Folder's own text lives in `<Folder>/<Folder name>.md`. It follows the Folder's name unless
        // a child Document of that name is an ordinary Item.
        let old_text = format!("{}{DOCUMENT_EXT}", node.name);
        let new_text = format!("{new_file}{DOCUMENT_EXT}");
        let has_text = node.is_folder()
            && old_path.join(&old_text).is_file()
            && !node.children.iter().flatten().any(|c| c.name == old_text);
        if node.is_folder() {
            let inside: Vec<String> = dir_names(&old_path)
                .into_iter()
                .filter(|n| !(has_text && *n == old_text))
                .collect();
            names::check_free(&new_text, inside.iter().map(String::as_str))
                .map_err(|_| CoreError::NameBlocked)?;
        }

        let from_rel = self.item_path(id)?;
        let to_rel = sibling_rel(&from_rel, &new_file);
        self.rewrite(
            "rename",
            &from_rel,
            &to_rel,
            || {
                rename_path(&old_path, &new_path)?;
                if has_text {
                    if let Err(err) =
                        rename_path(&new_path.join(&old_text), &new_path.join(&new_text))
                    {
                        let _ = rename_path(&new_path, &old_path);
                        return Err(err);
                    }
                }
                Ok(())
            },
            || {
                if has_text {
                    let _ = rename_path(&new_path.join(&new_text), &new_path.join(&old_text));
                }
                let _ = rename_path(&new_path, &old_path);
            },
            |binder| {
                if let Some(target) = binder.node_mut(id) {
                    target.name = new_file.clone();
                }
            },
        )
    }

    /// Moves a live Item into `parent` at `index`, which is the Item's final position (`None` for the
    /// end). Moving inside the same parent reorders.
    pub fn item_move(
        &mut self,
        id: &str,
        parent: &Parent,
        index: Option<usize>,
    ) -> Result<(), CoreError> {
        let loc = self.live_loc(id)?;
        let node = self.live_node(id)?;
        let dest = self.dest(parent)?;
        if dest.chain.iter().any(|(ancestor, _)| ancestor == id) {
            return Err(CoreError::NotFound);
        }
        let relocate = |binder: &mut Binder| {
            if let Some(taken) = binder.take(id) {
                binder.insert(dest.section, dest.parent_id(), index, taken);
            }
        };
        if dest.section == loc.section && dest.parent_id() == loc.parent_id() {
            return self.mutate_and_commit(relocate, || {});
        }
        if node.is_document() {
            names::check_document_name(strip_document_ext(&node.name), dest.folder_title())?;
        }
        let siblings = self.sibling_names(&dest, None);
        names::check_free(&node.name, siblings.iter().map(String::as_str))?;
        let from = self.dest_dir(&loc.dest()).join(&node.name);
        let to = self.dest_dir(&dest).join(&node.name);
        let from_rel = self.item_path(id)?;
        let to_rel = format!("{}/{}", self.dest_rel(&dest), node.name);
        self.rewrite(
            "move",
            &from_rel,
            &to_rel,
            || Ok(fs::rename(&from, &to)?),
            || {
                let _ = fs::rename(&to, &from);
            },
            relocate,
        )
    }

    fn section_dir(&self, section: Section) -> PathBuf {
        self.root().join(section.dir_name())
    }

    fn dest_dir(&self, dest: &Dest) -> PathBuf {
        let mut dir = self.section_dir(dest.section);
        for (_, name) in &dest.chain {
            dir.push(name);
        }
        dir
    }

    fn live_loc(&self, id: &str) -> Result<Loc, CoreError> {
        match self.binder.locate(id) {
            Some(loc) if loc.section != Section::Trash => Ok(loc),
            _ => Err(CoreError::NotFound),
        }
    }

    fn live_node(&self, id: &str) -> Result<Node, CoreError> {
        self.live_loc(id)?;
        self.binder.node(id).cloned().ok_or(CoreError::NotFound)
    }

    fn dest(&self, parent: &Parent) -> Result<Dest, CoreError> {
        match parent {
            Parent::Section(Section::Trash) => Err(CoreError::NotFound),
            Parent::Section(section) => Ok(Dest {
                section: *section,
                chain: Vec::new(),
            }),
            Parent::Item(id) => {
                let loc = self.live_loc(id)?;
                let node = self.binder.node(id).ok_or(CoreError::NotFound)?;
                if !node.is_folder() {
                    return Err(CoreError::NotFound);
                }
                let mut chain = loc.ancestors;
                chain.push((node.id.clone(), node.name.clone()));
                Ok(Dest {
                    section: loc.section,
                    chain,
                })
            }
        }
    }

    /// Names in the destination, from the tree and from the disk, so a file that is not an Item still
    /// counts. `leave_out` is an exact name to drop (the Item being renamed).
    fn sibling_names(&self, dest: &Dest, leave_out: Option<&str>) -> Vec<String> {
        let mut found: Vec<String> = self
            .binder
            .children(dest.section, dest.parent_id())
            .unwrap_or(&[])
            .iter()
            .map(|n| n.name.clone())
            .collect();
        found.extend(dir_names(&self.dest_dir(dest)));
        if let Some(name) = leave_out {
            found.retain(|n| n != name);
        }
        found
    }

    fn lookup(&self, spec: &str) -> Result<(Section, Option<String>), CoreError> {
        if let Some(id) = spec.strip_prefix("id:") {
            let loc = self.binder.locate(id).ok_or(CoreError::NotFound)?;
            return Ok((loc.section, Some(id.to_string())));
        }
        let mut parts = spec.split('/').filter(|p| !p.is_empty());
        let first = parts.next().ok_or(CoreError::NotFound)?;
        let section = Section::ALL
            .into_iter()
            .find(|s| s.dir_name() == first)
            .ok_or(CoreError::NotFound)?;
        let mut list = self.binder.list(section);
        let mut id = None;
        for part in parts {
            let with_ext = format!("{part}{DOCUMENT_EXT}");
            let node = list
                .iter()
                .find(|n| n.name == part)
                .or_else(|| list.iter().find(|n| n.is_document() && n.name == with_ext))
                .ok_or(CoreError::NotFound)?;
            id = Some(node.id.clone());
            list = node.children.as_deref().unwrap_or(&[]);
        }
        Ok((section, id))
    }

    /// A ULID that no Item, missing Item or index entry has used.
    fn new_id(&self) -> String {
        let used = self.binder.all_ids();
        loop {
            let id = ulid::Ulid::generate().to_string();
            if !used.contains(&id) && self.index.get(&id).is_none() {
                return id;
            }
        }
    }

    /// The Project-relative path of a destination folder, with `/` separators.
    fn dest_rel(&self, dest: &Dest) -> String {
        let mut parts = vec![dest.section.dir_name().to_string()];
        parts.extend(dest.chain.iter().map(|(_, name)| name.clone()));
        parts.join("/")
    }

    /// Runs one change that moves an Item on disk and may rewrite links, in the order that keeps a
    /// failure recoverable: journal the link rewrites, `fs_step` on disk, `mutate` the tree and write
    /// `binder.json`, then finish the journal. If `fs_step` fails the journal is dropped and nothing
    /// changed. If `binder.json` cannot be written, `undo` reverses the disk change, the tree goes back
    /// and the journal is dropped.
    fn rewrite(
        &mut self,
        op: &str,
        from_rel: &str,
        to_rel: &str,
        fs_step: impl FnOnce() -> Result<(), CoreError>,
        undo: impl FnOnce(),
        mutate: impl FnOnce(&mut Binder),
    ) -> Result<(), CoreError> {
        let journal = self.begin_rewrite(op, from_rel, to_rel)?;
        if let Err(err) = fs_step() {
            self.abort_rewrite(journal);
            return Err(err);
        }
        let result = self.mutate_and_commit(mutate, undo);
        self.settle_rewrite(journal, result)
    }

    /// Changes the tree and writes `binder.json`; on a failed write `undo` runs and the tree and index
    /// go back.
    fn mutate_and_commit(
        &mut self,
        mutate: impl FnOnce(&mut Binder),
        undo: impl FnOnce(),
    ) -> Result<(), CoreError> {
        let before = self.snapshot();
        mutate(&mut self.binder);
        self.commit(before, undo)
    }

    /// Ends a change that may have a journal: finish the link rewrites after a success, or drop the
    /// journal after a failure.
    fn settle_rewrite(
        &mut self,
        journal: Option<crate::journal::Journal>,
        result: Result<(), CoreError>,
    ) -> Result<(), CoreError> {
        match result {
            Ok(()) => {
                self.finish_rewrite(journal);
                Ok(())
            }
            Err(err) => {
                self.abort_rewrite(journal);
                Err(err)
            }
        }
    }

    fn snapshot(&self) -> (Binder, Index) {
        (self.binder.clone(), self.index.clone())
    }

    /// Writes `binder.json`, then the index. If `binder.json` cannot be written, `undo` reverses the
    /// disk change and the tree and index go back to `before`. The index is a cache, so failing to
    /// write it is not an error.
    fn commit(&mut self, before: (Binder, Index), undo: impl FnOnce()) -> Result<(), CoreError> {
        match self.write_binder() {
            Ok(()) => {
                self.write_index();
                Ok(())
            }
            Err(err) => {
                (self.binder, self.index) = before;
                undo();
                Err(err)
            }
        }
    }

    pub(crate) fn write_binder(&self) -> Result<(), CoreError> {
        let mut text = serde_json::to_string_pretty(&self.binder).map_err(|e| CoreError::Io {
            message: e.to_string(),
        })?;
        text.push('\n');
        atomic::write(&self.lazuli_dir().join(BINDER_FILE), text.as_bytes())
    }

    pub(crate) fn write_index(&self) {
        let _ = self.index.save(&self.lazuli_dir());
    }
}

/// The path of a sibling of `path` called `name`.
fn sibling_rel(path: &str, name: &str) -> String {
    match path.rsplit_once('/') {
        Some((parent, _)) => format!("{parent}/{name}"),
        None => name.to_string(),
    }
}

/// Splits a name into the part a number goes after and the extension. Folders have no extension.
pub(super) fn split_name(name: &str, folder: bool) -> (String, String) {
    match name.rfind('.') {
        Some(pos) if !folder && pos > 0 => (name[..pos].to_string(), name[pos..].to_string()),
        _ => (name.to_string(), String::new()),
    }
}

/// `stem + ext`, or `stem 2 + ext`, `stem 3 + ext`… , the first that clashes with no sibling. A Document
/// must also not take the name of the Folder it sits in (`folder_title`).
pub(super) fn free_file_name(
    stem: &str,
    ext: &str,
    siblings: &[String],
    folder_title: Option<&str>,
    is_document: bool,
) -> String {
    let free = |stem: &str| {
        let file = format!("{stem}{ext}");
        names::find_clash(&file, siblings.iter().map(String::as_str)).is_none()
            && !(is_document && folder_title.is_some_and(|f| names::clashes(stem, f)))
    };
    if free(stem) {
        return format!("{stem}{ext}");
    }
    let numbered = (2u64..)
        .map(|n| format!("{stem} {n}"))
        .find(|candidate| free(candidate))
        .expect("an unbounded counter always finds a free name");
    format!("{numbered}{ext}")
}

/// The entry names in a folder. A folder that cannot be read has none.
pub(super) fn dir_names(dir: &Path) -> Vec<String> {
    fs::read_dir(dir)
        .map(|entries| {
            entries
                .flatten()
                .map(|e| e.file_name().to_string_lossy().into_owned())
                .collect()
        })
        .unwrap_or_default()
}

fn create_empty_file(path: &Path) -> Result<(), CoreError> {
    let file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(|err| match err.kind() {
            std::io::ErrorKind::AlreadyExists => CoreError::NameTaken,
            _ => err.into(),
        })?;
    file.sync_all()?;
    if let Some(parent) = path.parent() {
        atomic::sync_dir(parent)?;
    }
    Ok(())
}

/// Renames inside one folder. A rename that only changes case goes through a temporary name, so it
/// works on case-insensitive file systems too.
fn rename_path(from: &Path, to: &Path) -> Result<(), CoreError> {
    rename_path_with(from, to, &mut |a, b| fs::rename(a, b))
}

fn rename_path_with(
    from: &Path,
    to: &Path,
    rename: &mut dyn FnMut(&Path, &Path) -> std::io::Result<()>,
) -> Result<(), CoreError> {
    let case_only = match (from.file_name(), to.file_name()) {
        (Some(a), Some(b)) => a != b && names::clashes(&a.to_string_lossy(), &b.to_string_lossy()),
        _ => false,
    };
    if !case_only {
        rename(from, to)?;
        return Ok(());
    }
    let temp = from.with_file_name(format!(".lazuli-rename-{}", ulid::Ulid::generate()));
    rename(from, &temp)?;
    if let Err(err) = rename(&temp, to) {
        let _ = rename(&temp, from);
        return Err(err.into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn calls(from: &str, to: &str) -> Vec<(PathBuf, PathBuf)> {
        let mut seen = Vec::new();
        rename_path_with(Path::new(from), Path::new(to), &mut |a, b| {
            seen.push((a.to_path_buf(), b.to_path_buf()));
            Ok(())
        })
        .unwrap();
        seen
    }

    #[test]
    fn a_case_only_rename_goes_through_a_temporary_name_in_the_same_folder() {
        let seen = calls(
            "/p/Manuscript/chapter one.md",
            "/p/Manuscript/Chapter One.md",
        );
        assert_eq!(seen.len(), 2);
        let temp = &seen[0].1;
        assert_eq!(temp.parent(), Some(Path::new("/p/Manuscript")));
        assert!(temp
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with(".lazuli-rename-"));
        assert_eq!(seen[0].0, Path::new("/p/Manuscript/chapter one.md"));
        assert_eq!(
            seen[1],
            (temp.clone(), PathBuf::from("/p/Manuscript/Chapter One.md"))
        );
    }

    #[test]
    fn any_other_rename_is_one_step() {
        let seen = calls("/p/Manuscript/A.md", "/p/Manuscript/B.md");
        assert_eq!(
            seen,
            [(
                PathBuf::from("/p/Manuscript/A.md"),
                PathBuf::from("/p/Manuscript/B.md")
            )]
        );
    }

    #[test]
    fn a_failed_second_step_puts_the_original_back() {
        let mut seen = Vec::new();
        let mut step = 0;
        let result = rename_path_with(Path::new("/p/a.md"), Path::new("/p/A.md"), &mut |a, b| {
            step += 1;
            seen.push((a.to_path_buf(), b.to_path_buf()));
            if step == 2 {
                Err(std::io::Error::other("boom"))
            } else {
                Ok(())
            }
        });
        assert!(result.is_err());
        assert_eq!(seen.len(), 3);
        assert_eq!(seen[2], (seen[0].1.clone(), PathBuf::from("/p/a.md")));
    }
}
