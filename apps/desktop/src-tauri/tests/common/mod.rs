//! The Project actions the commands run through [`Shell::with_project`], as methods, so the tests can
//! call them with the same DTOs the UI sends.

#![allow(dead_code)]

use lazuli_core::project::Registry;
use lazuli_core::CoreError;
use lazuli_desktop_lib::dto::{
    to_u32, BinderDto, ItemKindDto, NodeDto, OpenedDto, ParentDto, ResolveChoiceDto,
    ResolveOutcomeDto, SaveOutcomeDto, SnapshotReasonDto,
};
use lazuli_desktop_lib::shell::Shell;
use std::path::{Path, PathBuf};

/// Makes a Project folder with the core, then lets it go so the shell can open it.
pub fn make_project(parent: &Path, name: &str) -> PathBuf {
    let project = Registry::default().create(parent, name).unwrap();
    let root = project.root().to_path_buf();
    project.close();
    root
}

pub fn state_json(data: &Path) -> serde_json::Value {
    serde_json::from_slice(&std::fs::read(data.join("state.json")).unwrap()).unwrap()
}

pub trait ProjectActions {
    fn binder_get(&self, window: &str) -> Result<BinderDto, CoreError>;
    fn item_create(
        &self,
        window: &str,
        parent: ParentDto,
        index: Option<u32>,
        kind: ItemKindDto,
        name: Option<String>,
    ) -> Result<NodeDto, CoreError>;
    fn item_rename(&self, window: &str, id: &str, name: &str) -> Result<(), CoreError>;
    fn item_move(
        &self,
        window: &str,
        id: &str,
        parent: ParentDto,
        index: Option<u32>,
    ) -> Result<(), CoreError>;
    fn item_trash(&self, window: &str, id: &str) -> Result<(), CoreError>;
    fn item_put_back(&self, window: &str, id: &str) -> Result<(), CoreError>;
    fn trash_remove(&self, window: &str, id: &str) -> Result<(), CoreError>;
    fn trash_empty(&self, window: &str) -> Result<u32, CoreError>;
    fn document_open(&self, window: &str, id: &str) -> Result<OpenedDto, CoreError>;
    fn document_save(
        &self,
        window: &str,
        id: &str,
        base_hash: &str,
        text: &str,
    ) -> Result<SaveOutcomeDto, CoreError>;
    fn document_resolve(
        &self,
        window: &str,
        id: &str,
        disk_hash: &str,
        mine_text: &str,
        choice: ResolveChoiceDto,
    ) -> Result<ResolveOutcomeDto, CoreError>;
    fn snapshot_write(
        &self,
        window: &str,
        id: &str,
        text: &str,
        reason: SnapshotReasonDto,
    ) -> Result<(), CoreError>;
    fn document_recreate(&self, window: &str, id: &str) -> Result<OpenedDto, CoreError>;
    fn document_close(&self, window: &str) -> Result<(), CoreError>;
    fn save_copy(&self, window: &str, text: &str, dest: &Path) -> Result<(), CoreError>;
}

impl ProjectActions for Shell {
    fn binder_get(&self, window: &str) -> Result<BinderDto, CoreError> {
        self.with_project(window, |p| Ok(BinderDto::from(&p.binder_get())), false)
    }

    fn item_create(
        &self,
        window: &str,
        parent: ParentDto,
        index: Option<u32>,
        kind: ItemKindDto,
        name: Option<String>,
    ) -> Result<NodeDto, CoreError> {
        self.with_project(
            window,
            |p| {
                let node = p.item_create(
                    &parent.into(),
                    index.map(|i| i as usize),
                    kind.into(),
                    name.as_deref(),
                )?;
                Ok(NodeDto::from(&node))
            },
            true,
        )
    }

    fn item_rename(&self, window: &str, id: &str, name: &str) -> Result<(), CoreError> {
        self.with_project(window, |p| p.item_rename(id, name), true)
    }

    fn item_move(
        &self,
        window: &str,
        id: &str,
        parent: ParentDto,
        index: Option<u32>,
    ) -> Result<(), CoreError> {
        self.with_project(
            window,
            |p| p.item_move(id, &parent.into(), index.map(|i| i as usize)),
            true,
        )
    }

    fn item_trash(&self, window: &str, id: &str) -> Result<(), CoreError> {
        self.with_project(window, |p| p.item_trash(id), true)
    }

    fn item_put_back(&self, window: &str, id: &str) -> Result<(), CoreError> {
        self.with_project(window, |p| p.item_put_back(id), true)
    }

    fn trash_remove(&self, window: &str, id: &str) -> Result<(), CoreError> {
        let trasher = self.trasher();
        self.with_project(window, |p| p.trash_remove(id, trasher.as_ref()), true)
    }

    fn trash_empty(&self, window: &str) -> Result<u32, CoreError> {
        let trasher = self.trasher();
        self.with_project(
            window,
            |p| p.trash_empty(trasher.as_ref()).map(to_u32),
            true,
        )
    }

    fn document_open(&self, window: &str, id: &str) -> Result<OpenedDto, CoreError> {
        self.with_project(window, |p| p.document_open(id).map(Into::into), false)
    }

    fn document_save(
        &self,
        window: &str,
        id: &str,
        base_hash: &str,
        text: &str,
    ) -> Result<SaveOutcomeDto, CoreError> {
        self.with_project(
            window,
            |p| p.document_save(id, base_hash, text).map(Into::into),
            false,
        )
    }

    fn document_resolve(
        &self,
        window: &str,
        id: &str,
        disk_hash: &str,
        mine_text: &str,
        choice: ResolveChoiceDto,
    ) -> Result<ResolveOutcomeDto, CoreError> {
        self.with_project(
            window,
            |p| {
                p.document_resolve(id, disk_hash, mine_text, choice.into())
                    .map(Into::into)
            },
            false,
        )
    }

    fn snapshot_write(
        &self,
        window: &str,
        id: &str,
        text: &str,
        reason: SnapshotReasonDto,
    ) -> Result<(), CoreError> {
        self.with_project(
            window,
            |p| p.snapshot_write(id, text, reason.into()).map(|_| ()),
            false,
        )
    }

    fn document_recreate(&self, window: &str, id: &str) -> Result<OpenedDto, CoreError> {
        self.with_project(window, |p| p.document_recreate(id).map(Into::into), false)
    }

    fn document_close(&self, window: &str) -> Result<(), CoreError> {
        self.with_project(
            window,
            |p| {
                p.document_close();
                Ok(())
            },
            false,
        )
    }

    fn save_copy(&self, window: &str, text: &str, dest: &Path) -> Result<(), CoreError> {
        self.with_project(window, |p| p.save_copy(text, dest), false)
    }
}
