//! Trash handling: moving an Item to the Trash, putting it back, and emptying the Trash.

use super::{dir_names, free_file_name, split_name, Dest, Origin, Parent, Section};
use crate::names::DOCUMENT_EXT;
use crate::project::Project;
use crate::CoreError;
use serde_json::Map;
use std::fs;
use std::path::{Path, PathBuf};

const NOTES_DIR: &str = "notes";
const SNAPSHOTS_DIR: &str = "snapshots";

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

impl Project {
    /// Moves a live Item to the top level of `Trash/` and records where it came from. A name clash in
    /// `Trash/` adds ` 2`, ` 3`…
    pub fn item_trash(&mut self, id: &str) -> Result<(), CoreError> {
        let loc = self.live_loc(id)?;
        let node = self.live_node(id)?;
        let trash_dir = self.section_dir(Section::Trash);
        let trash_dest = Dest::top(Section::Trash);
        let siblings = self.sibling_names(&trash_dest, None);
        let (stem, ext) = split_name(&node.name, node.is_folder());
        let new_name = free_file_name(&stem, &ext, &siblings, None, false);

        let from = self.dest_dir(&loc.dest()).join(&node.name);
        let to = trash_dir.join(&new_name);
        fs::create_dir_all(&trash_dir)?;
        let from_rel = self.item_path(id)?;
        let to_rel = format!("{}/{new_name}", Section::Trash.dir_name());
        self.rewrite(
            "trash",
            &from_rel,
            &to_rel,
            || Ok(fs::rename(&from, &to)?),
            || {
                let _ = fs::rename(&to, &from);
            },
            |binder| {
                if let Some(mut taken) = binder.take(id) {
                    taken.origin = Some(Origin {
                        section: loc.section,
                        parent: loc
                            .parent_id()
                            .map_or_else(|| loc.section.key().to_string(), str::to_string),
                        index: loc.index,
                        name: taken.name.clone(),
                        extra: Map::new(),
                    });
                    taken.name = new_name.clone();
                    binder.trash.push(taken);
                }
            },
        )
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
                let top = Dest::top(origin.section);
                if origin.parent == origin.section.key() {
                    (top, Some(origin.index))
                } else {
                    match self.dest(&Parent::Item(origin.parent.clone())) {
                        Ok(folder) => (folder, Some(origin.index)),
                        Err(_) => (top, None),
                    }
                }
            }
            _ => (Dest::top(Section::Manuscript), None),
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
        self.rewrite(
            "put_back",
            &from_rel,
            &to_rel,
            || Ok(fs::rename(&from, &to)?),
            || {
                let _ = fs::rename(&to, &from);
            },
            |binder| {
                if let Some(mut taken) = binder.take(id) {
                    taken.name = chosen.clone();
                    taken.origin = None;
                    binder.insert(dest.section, dest.parent_id(), index, taken);
                }
            },
        )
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
        let nodes = self.binder.trash.clone();
        let mut count = 0;
        let mut failure = None;

        for node in &nodes {
            match self.discard_trashed(node, trasher) {
                Ok(()) => count += 1,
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

    /// Moves one top-level Trash Item, with its notes and snapshot folders, to the system trash and
    /// drops its ids. A move to the system trash cannot be undone, so the tree stays pruned in memory
    /// even if `binder.json` cannot be written; the error is returned and the next write drops it.
    pub fn trash_remove(&mut self, id: &str, trasher: &dyn Trasher) -> Result<(), CoreError> {
        let loc = self.binder.locate(id).ok_or(CoreError::NotFound)?;
        if loc.section != Section::Trash || !loc.ancestors.is_empty() {
            return Err(CoreError::NotFound);
        }
        let node = self.binder.node(id).cloned().ok_or(CoreError::NotFound)?;
        self.discard_trashed(&node, trasher)?;
        self.write_binder()?;
        self.write_index();
        Ok(())
    }

    fn discard_trashed(
        &mut self,
        node: &super::Node,
        trasher: &dyn Trasher,
    ) -> Result<(), CoreError> {
        let path = self.section_dir(Section::Trash).join(&node.name);
        if fs::symlink_metadata(&path).is_ok() {
            trasher.trash(&path)?;
        }
        let lazuli = self.lazuli_dir();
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
        self.bump_rev();
        self.binder.trash.retain(|n| n.id != node.id);
        for id in node.subtree_ids() {
            self.index.remove(&id);
        }
        Ok(())
    }
}
