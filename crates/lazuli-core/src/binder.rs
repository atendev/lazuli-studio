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

use crate::index::{hash_bytes, Index};
use crate::project::{Project, BINDER_FILE};
use crate::{atomic, names, CoreError};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::path::{Path, PathBuf};

const FOLDER_UNTITLED: &str = "Untitled Folder";
const DOCUMENT_EXT: &str = ".md";
const NOTES_DIR: &str = "notes";
const SNAPSHOTS_DIR: &str = "snapshots";

/// One of the three section folders at the Project root.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Section {
    Manuscript,
    Research,
    Trash,
}

impl Section {
    pub const ALL: [Section; 3] = [Section::Manuscript, Section::Research, Section::Trash];

    /// The folder's fixed name at the Project root.
    pub fn dir_name(self) -> &'static str {
        match self {
            Section::Manuscript => "Manuscript",
            Section::Research => "Research",
            Section::Trash => "Trash",
        }
    }

    /// The key in `binder.json`, also the name a Trash origin uses for a section's top level.
    pub fn key(self) -> &'static str {
        match self {
            Section::Manuscript => "manuscript",
            Section::Research => "research",
            Section::Trash => "trash",
        }
    }
}

/// Where a top-level Trash node came from.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Origin {
    pub section: Section,
    /// The parent Folder's id, or the section key when the Item sat at the section's top level.
    pub parent: String,
    pub index: usize,
    /// The name before any clash rename in the Trash.
    pub name: String,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

/// A node of the tree: a Folder (it has `children`) or a file.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Node {
    pub id: String,
    /// The on-disk name, extension included.
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<Node>>,
    /// Only on top-level Trash nodes.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub origin: Option<Origin>,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

impl Node {
    pub fn is_folder(&self) -> bool {
        self.children.is_some()
    }

    /// A Markdown file that is not a Folder.
    pub fn is_document(&self) -> bool {
        !self.is_folder() && has_document_ext(&self.name)
    }

    /// Whether `id` is anywhere below this node.
    pub fn has_descendant(&self, id: &str) -> bool {
        self.children
            .iter()
            .flatten()
            .any(|c| c.id == id || c.has_descendant(id))
    }

    /// This node's id and the ids of everything below it.
    pub fn subtree_ids(&self) -> Vec<String> {
        let mut ids = vec![self.id.clone()];
        for child in self.children.iter().flatten() {
            ids.extend(child.subtree_ids());
        }
        ids
    }
}

/// An Item the last reconcile could not find on disk. Reconcile owns these.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MissingItem {
    pub id: String,
    pub path: String,
    #[serde(default)]
    pub parent: String,
    #[serde(default)]
    pub index: usize,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

/// The whole of `binder.json`. Keys Lazuli does not understand are kept.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Binder {
    #[serde(default)]
    pub manuscript: Vec<Node>,
    #[serde(default)]
    pub research: Vec<Node>,
    #[serde(default)]
    pub trash: Vec<Node>,
    #[serde(default)]
    pub missing: Vec<MissingItem>,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

/// Where an Item sits: its section, its ancestor Folders (id and name, outermost first) and its index.
#[derive(Debug, Clone, PartialEq)]
pub struct Loc {
    pub section: Section,
    pub ancestors: Vec<(String, String)>,
    pub index: usize,
}

impl Loc {
    fn parent_id(&self) -> Option<&str> {
        self.ancestors.last().map(|(id, _)| id.as_str())
    }
}

impl Binder {
    /// The top-level nodes of a section.
    pub fn list(&self, section: Section) -> &[Node] {
        match section {
            Section::Manuscript => &self.manuscript,
            Section::Research => &self.research,
            Section::Trash => &self.trash,
        }
    }

    fn list_mut(&mut self, section: Section) -> &mut Vec<Node> {
        match section {
            Section::Manuscript => &mut self.manuscript,
            Section::Research => &mut self.research,
            Section::Trash => &mut self.trash,
        }
    }

    /// The node with this id, anywhere in the three sections.
    pub fn node(&self, id: &str) -> Option<&Node> {
        fn search<'a>(list: &'a [Node], id: &str) -> Option<&'a Node> {
            for node in list {
                if node.id == id {
                    return Some(node);
                }
                if let Some(found) = node.children.as_deref().and_then(|c| search(c, id)) {
                    return Some(found);
                }
            }
            None
        }
        Section::ALL.iter().find_map(|s| search(self.list(*s), id))
    }

    fn node_mut(&mut self, id: &str) -> Option<&mut Node> {
        let section = Section::ALL.into_iter().find(|s| {
            self.list(*s)
                .iter()
                .any(|n| n.id == id || n.has_descendant(id))
        })?;
        find_mut(self.list_mut(section), id)
    }

    /// Where the node with this id sits.
    pub fn locate(&self, id: &str) -> Option<Loc> {
        fn search(list: &[Node], id: &str, trail: &mut Vec<(String, String)>) -> Option<usize> {
            for (i, node) in list.iter().enumerate() {
                if node.id == id {
                    return Some(i);
                }
                if let Some(children) = &node.children {
                    trail.push((node.id.clone(), node.name.clone()));
                    if let Some(found) = search(children, id, trail) {
                        return Some(found);
                    }
                    trail.pop();
                }
            }
            None
        }
        Section::ALL.iter().find_map(|section| {
            let mut ancestors = Vec::new();
            search(self.list(*section), id, &mut ancestors).map(|index| Loc {
                section: *section,
                ancestors,
                index,
            })
        })
    }

    /// The children of a Folder, or of the section's top level when `parent` is `None`.
    fn children(&self, section: Section, parent: Option<&str>) -> Option<&[Node]> {
        match parent {
            None => Some(self.list(section)),
            Some(id) => self.node(id)?.children.as_deref(),
        }
    }

    fn take(&mut self, id: &str) -> Option<Node> {
        fn remove(list: &mut Vec<Node>, id: &str) -> Option<Node> {
            if let Some(pos) = list.iter().position(|n| n.id == id) {
                return Some(list.remove(pos));
            }
            list.iter_mut()
                .filter_map(|n| n.children.as_mut())
                .find_map(|children| remove(children, id))
        }
        Section::ALL
            .into_iter()
            .find_map(|s| remove(self.list_mut(s), id))
    }

    /// Inserts `node` at `index` (clamped, `None` for the end) in a Folder or a section's top level.
    fn insert(&mut self, section: Section, parent: Option<&str>, index: Option<usize>, node: Node) {
        let list = match parent {
            None => Some(self.list_mut(section)),
            Some(id) => find_mut(self.list_mut(section), id).and_then(|n| n.children.as_mut()),
        };
        if let Some(list) = list {
            let at = index.unwrap_or(list.len()).min(list.len());
            list.insert(at, node);
        }
    }

    pub(crate) fn all_ids(&self) -> Vec<String> {
        let mut ids = Vec::new();
        for section in Section::ALL {
            for node in self.list(section) {
                ids.extend(node.subtree_ids());
            }
        }
        ids.extend(self.missing.iter().map(|m| m.id.clone()));
        ids
    }
}

fn find_mut<'a>(list: &'a mut [Node], id: &str) -> Option<&'a mut Node> {
    for node in list.iter_mut() {
        if node.id == id {
            return Some(node);
        }
        if node.has_descendant(id) {
            return find_mut(node.children.as_mut()?, id);
        }
    }
    None
}

/// What kind of Item `item_create` makes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ItemKind {
    Document,
    Folder,
}

/// Where an Item goes: the top of a section, or inside a Folder.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Parent {
    Section(Section),
    Item(String),
}

/// Moves things to the system trash. Empty Trash goes through this so tests can use a folder instead.
pub trait Trasher {
    fn trash(&self, path: &Path) -> Result<(), CoreError>;
}

/// The freedesktop Trash on Linux, the Recycle Bin on Windows, the Trash on macOS.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemTrash;

impl Trasher for SystemTrash {
    fn trash(&self, path: &Path) -> Result<(), CoreError> {
        trash::delete(path).map_err(|e| CoreError::Io {
            message: e.to_string(),
        })
    }
}

/// A stand-in for the system trash that moves things into a folder. A clash gets ` 2`, ` 3`…
#[derive(Debug, Clone)]
pub struct DirTrash {
    dir: PathBuf,
}

impl DirTrash {
    pub fn new(dir: impl Into<PathBuf>) -> Self {
        DirTrash { dir: dir.into() }
    }
}

impl Trasher for DirTrash {
    fn trash(&self, path: &Path) -> Result<(), CoreError> {
        let name = path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default();
        let mut target = self.dir.join(&name);
        for n in 2u64.. {
            if fs::symlink_metadata(&target).is_err() {
                break;
            }
            target = self.dir.join(format!("{name} {n}"));
        }
        fs::rename(path, target)?;
        Ok(())
    }
}

/// A resolved destination: a section's top level (`chain` empty) or a live Folder (`chain` is the
/// Folder and its ancestors, outermost first).
struct Dest {
    section: Section,
    chain: Vec<(String, String)>,
}

impl Dest {
    fn parent_id(&self) -> Option<&str> {
        self.chain.last().map(|(id, _)| id.as_str())
    }

    fn folder_title(&self) -> Option<&str> {
        self.chain.last().map(|(_, name)| name.as_str())
    }
}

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
        let dest = Dest {
            section: loc.section,
            chain: loc.ancestors.clone(),
        };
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
        let journal = self.begin_rewrite("rename", &from_rel, &to_rel)?;
        let result = (|| {
            rename_path(&old_path, &new_path)?;
            if has_text {
                if let Err(err) = rename_path(&new_path.join(&old_text), &new_path.join(&new_text))
                {
                    let _ = rename_path(&new_path, &old_path);
                    return Err(err);
                }
            }
            let before = self.snapshot();
            if let Some(target) = self.binder.node_mut(id) {
                target.name = new_file;
            }
            self.commit(before, || {
                if has_text {
                    let _ = rename_path(&new_path.join(&new_text), &new_path.join(&old_text));
                }
                let _ = rename_path(&new_path, &old_path);
            })
        })();
        self.settle_rewrite(journal, result)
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
        let same_parent = dest.section == loc.section && dest.parent_id() == loc.parent_id();
        let mut moved_from = None;
        let mut journal = None;
        if !same_parent {
            if node.is_document() {
                names::check_document_name(strip_document_ext(&node.name), dest.folder_title())?;
            }
            let siblings = self.sibling_names(&dest, None);
            names::check_free(&node.name, siblings.iter().map(String::as_str))?;
            let from = self
                .dest_dir(&Dest {
                    section: loc.section,
                    chain: loc.ancestors.clone(),
                })
                .join(&node.name);
            let to = self.dest_dir(&dest).join(&node.name);
            let from_rel = self.item_path(id)?;
            let to_rel = format!("{}/{}", self.dest_rel(&dest), node.name);
            journal = self.begin_rewrite("move", &from_rel, &to_rel)?;
            if let Err(err) = fs::rename(&from, &to) {
                self.abort_rewrite(journal);
                return Err(err.into());
            }
            moved_from = Some((from, to));
        }
        let result = (|| {
            let before = self.snapshot();
            if let Some(taken) = self.binder.take(id) {
                self.binder
                    .insert(dest.section, dest.parent_id(), index, taken);
            }
            self.commit(before, || {
                if let Some((from, to)) = moved_from {
                    let _ = fs::rename(to, from);
                }
            })
        })();
        self.settle_rewrite(journal, result)
    }

    /// Moves a live Item to the top level of `Trash/` and records where it came from. A name clash in
    /// `Trash/` adds ` 2`, ` 3`…
    pub fn item_trash(&mut self, id: &str) -> Result<(), CoreError> {
        let loc = self.live_loc(id)?;
        let node = self.live_node(id)?;
        let trash_dir = self.section_dir(Section::Trash);
        let trash_dest = Dest {
            section: Section::Trash,
            chain: Vec::new(),
        };
        let siblings = self.sibling_names(&trash_dest, None);
        let (stem, ext) = split_name(&node.name, node.is_folder());
        let new_name = free_file_name(&stem, &ext, &siblings, None, false);

        let from = self
            .dest_dir(&Dest {
                section: loc.section,
                chain: loc.ancestors.clone(),
            })
            .join(&node.name);
        let to = trash_dir.join(&new_name);
        fs::create_dir_all(&trash_dir)?;
        let from_rel = self.item_path(id)?;
        let to_rel = format!("{}/{new_name}", Section::Trash.dir_name());
        let journal = self.begin_rewrite("trash", &from_rel, &to_rel)?;
        if let Err(err) = fs::rename(&from, &to) {
            self.abort_rewrite(journal);
            return Err(err.into());
        }

        let result = (|| {
            let before = self.snapshot();
            if let Some(mut taken) = self.binder.take(id) {
                taken.origin = Some(Origin {
                    section: loc.section,
                    parent: loc
                        .parent_id()
                        .map_or_else(|| loc.section.key().to_string(), str::to_string),
                    index: loc.index,
                    name: taken.name.clone(),
                    extra: Map::new(),
                });
                taken.name = new_name;
                self.binder.trash.push(taken);
            }
            self.commit(before, || {
                let _ = fs::rename(to, from);
            })
        })();
        self.settle_rewrite(journal, result)
    }

    /// Puts a top-level Trash node back where it came from, or at the end of its section when the old
    /// Folder is gone. Its old name comes back if it is free; otherwise a number is added and the id
    /// stays.
    pub fn item_put_back(&mut self, id: &str) -> Result<(), CoreError> {
        let loc = self.binder.locate(id).ok_or(CoreError::NotFound)?;
        if loc.section != Section::Trash || !loc.ancestors.is_empty() {
            return Err(CoreError::NotFound);
        }
        let node = self.binder.node(id).cloned().ok_or(CoreError::NotFound)?;

        let (dest, index) = match &node.origin {
            Some(origin) if origin.section != Section::Trash => {
                let top = Dest {
                    section: origin.section,
                    chain: Vec::new(),
                };
                if origin.parent == origin.section.key() {
                    (top, Some(origin.index))
                } else {
                    match self.dest(&Parent::Item(origin.parent.clone())) {
                        Ok(folder) => (folder, Some(origin.index)),
                        Err(_) => (top, None),
                    }
                }
            }
            _ => (
                Dest {
                    section: Section::Manuscript,
                    chain: Vec::new(),
                },
                None,
            ),
        };

        let desired = node
            .origin
            .as_ref()
            .map_or(node.name.as_str(), |o| o.name.as_str());
        let siblings = self.sibling_names(&dest, None);
        let (stem, ext) = split_name(desired, node.is_folder());
        let chosen = free_file_name(
            &stem,
            &ext,
            &siblings,
            dest.folder_title(),
            node.is_document(),
        );

        let from = self.section_dir(Section::Trash).join(&node.name);
        let to = self.dest_dir(&dest).join(&chosen);
        let from_rel = self.item_path(id)?;
        let to_rel = format!("{}/{chosen}", self.dest_rel(&dest));
        let journal = self.begin_rewrite("put_back", &from_rel, &to_rel)?;
        if let Err(err) = fs::rename(&from, &to) {
            self.abort_rewrite(journal);
            return Err(err.into());
        }

        let result = (|| {
            let before = self.snapshot();
            if let Some(mut taken) = self.binder.take(id) {
                taken.name = chosen;
                taken.origin = None;
                self.binder
                    .insert(dest.section, dest.parent_id(), index, taken);
            }
            self.commit(before, || {
                let _ = fs::rename(to, from);
            })
        })();
        self.settle_rewrite(journal, result)
    }

    /// Moves everything under `Trash/`, with the notes and snapshot folders of those Items, to the
    /// system trash, then drops their ids. Returns how many entries of `Trash/` went.
    ///
    /// If one entry cannot be moved, the ones already moved stay moved and are written to
    /// `binder.json`, and the error is returned. A move to the system trash cannot be undone, so if
    /// `binder.json` cannot be written afterwards the in-memory tree stays pruned to match the disk, the
    /// error is returned, and the next successful write drops the emptied Items.
    pub fn trash_empty(&mut self, trasher: &dyn Trasher) -> Result<usize, CoreError> {
        let trash_dir = self.section_dir(Section::Trash);
        let lazuli = self.lazuli_dir();
        let nodes = self.binder.trash.clone();
        let mut count = 0;
        let mut failure = None;

        for node in &nodes {
            let result = (|| -> Result<(), CoreError> {
                let path = trash_dir.join(&node.name);
                if fs::symlink_metadata(&path).is_ok() {
                    trasher.trash(&path)?;
                }
                for id in node.subtree_ids() {
                    for side in [
                        lazuli.join(NOTES_DIR).join(format!("{id}{DOCUMENT_EXT}")),
                        lazuli.join(SNAPSHOTS_DIR).join(&id),
                    ] {
                        if fs::symlink_metadata(&side).is_ok() {
                            trasher.trash(&side)?;
                        }
                    }
                }
                Ok(())
            })();
            match result {
                Ok(()) => {
                    self.binder.trash.retain(|n| n.id != node.id);
                    for id in node.subtree_ids() {
                        self.index.remove(&id);
                    }
                    count += 1;
                }
                Err(err) => {
                    failure = Some(err);
                    break;
                }
            }
        }

        if failure.is_none() {
            for name in dir_names(&trash_dir) {
                if name.starts_with('.') {
                    continue;
                }
                match trasher.trash(&trash_dir.join(&name)) {
                    Ok(()) => count += 1,
                    Err(err) => {
                        failure = Some(err);
                        break;
                    }
                }
            }
        }

        if count > 0 {
            self.write_binder()?;
            self.write_index();
        }
        match failure {
            Some(err) => Err(err),
            None => Ok(count),
        }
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

fn has_document_ext(name: &str) -> bool {
    name.len() > DOCUMENT_EXT.len()
        && name[name.len() - DOCUMENT_EXT.len()..].eq_ignore_ascii_case(DOCUMENT_EXT)
}

fn strip_document_ext(name: &str) -> &str {
    if has_document_ext(name) {
        &name[..name.len() - DOCUMENT_EXT.len()]
    } else {
        name
    }
}

/// Splits a name into the part a number goes after and the extension. Folders have no extension.
fn split_name(name: &str, folder: bool) -> (String, String) {
    match name.rfind('.') {
        Some(pos) if !folder && pos > 0 => (name[..pos].to_string(), name[pos..].to_string()),
        _ => (name.to_string(), String::new()),
    }
}

/// `stem + ext`, or `stem 2 + ext`, `stem 3 + ext`… , the first that clashes with no sibling. A Document
/// must also not take the name of the Folder it sits in (`folder_title`).
fn free_file_name(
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
fn dir_names(dir: &Path) -> Vec<String> {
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
