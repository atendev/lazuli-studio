//! The tree types: sections, nodes, and the lookups and edits on the in-memory tree.

use crate::names::has_document_ext;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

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
    pub(super) fn parent_id(&self) -> Option<&str> {
        self.ancestors.last().map(|(id, _)| id.as_str())
    }

    /// The folder this Item sits in, as a destination.
    pub(super) fn dest(&self) -> Dest {
        Dest {
            section: self.section,
            chain: self.ancestors.clone(),
        }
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

    pub(super) fn list_mut(&mut self, section: Section) -> &mut Vec<Node> {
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

    pub(super) fn node_mut(&mut self, id: &str) -> Option<&mut Node> {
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
    pub(super) fn children(&self, section: Section, parent: Option<&str>) -> Option<&[Node]> {
        match parent {
            None => Some(self.list(section)),
            Some(id) => self.node(id)?.children.as_deref(),
        }
    }

    pub(super) fn take(&mut self, id: &str) -> Option<Node> {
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
    pub(super) fn insert(
        &mut self,
        section: Section,
        parent: Option<&str>,
        index: Option<usize>,
        node: Node,
    ) {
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

/// A resolved destination: a section's top level (`chain` empty) or a live Folder (`chain` is the
/// Folder and its ancestors, outermost first).
pub(super) struct Dest {
    pub(super) section: Section,
    pub(super) chain: Vec<(String, String)>,
}

impl Dest {
    /// The top level of a section.
    pub(super) fn top(section: Section) -> Self {
        Dest {
            section,
            chain: Vec::new(),
        }
    }

    pub(super) fn parent_id(&self) -> Option<&str> {
        self.chain.last().map(|(id, _)| id.as_str())
    }

    pub(super) fn folder_title(&self) -> Option<&str> {
        self.chain.last().map(|(_, name)| name.as_str())
    }
}
