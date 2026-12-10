//! Reconcile: bring `binder.json` in line with the disk after outside changes.
//!
//! It runs when a Project opens and, later, when the watcher reports a change. The nine steps are in
//! `docs/project-format.md` (Outside changes) and run in that order; each step only sees what the
//! earlier ones left unmatched. The only files it writes are `binder.json` (when the tree changed) and
//! `.lazuli/index.json` (the hash cache). A missing section folder and a vanished empty Folder are
//! recreated on disk. Nothing else is created, moved or deleted.
//!
//! Two modelling choices the format leaves open:
//! - A [`MissingItem`] does not record whether it was a file or a Folder. Step 3 matches a returning
//!   entry by path alone. Step 5 treats a missing Item as a Folder when another missing Item names it as
//!   its parent.
//! - A Folder counts as having had text when `index.json` holds a hash under its id. The document module
//!   records that hash when it writes a Folder's text.

use crate::binder::{Binder, MissingItem, Node, Origin, Section};
use crate::index::{hash_bytes, Index};
use crate::names;
use crate::project::Project;
use crate::CoreError;
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::{HashMap, HashSet};
use std::fs;

/// One Item a reconcile added, brought back, recreated, lost or saw edited.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
pub struct Change {
    pub id: String,
    /// The Project-relative path with `/` separators.
    pub path: String,
}

/// An Item that kept its id but now sits at another path.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
pub struct Renamed {
    pub id: String,
    pub from: String,
    pub to: String,
}

/// What a reconcile changed.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
pub struct ReconcileReport {
    /// Step 6: new files and Folders, given new ids.
    pub added: Vec<Change>,
    /// Steps 2, 4 and 5: renamed or moved Items.
    pub renamed: Vec<Renamed>,
    /// Step 3: files and Folders that came back at a missing Item's path.
    pub returned: Vec<Change>,
    /// Step 7: empty Folders whose directory had gone, recreated.
    pub recreated: Vec<Change>,
    /// Step 8: Items whose file or directory is gone.
    pub missing: Vec<Change>,
    /// Step 9: files whose bytes changed outside Lazuli.
    pub edited: Vec<Change>,
    /// Whether `binder.json` was rewritten.
    pub binder_changed: bool,
}

impl ReconcileReport {
    /// `true` when the reconcile found nothing to change.
    pub fn is_empty(&self) -> bool {
        self.added.is_empty()
            && self.renamed.is_empty()
            && self.returned.is_empty()
            && self.recreated.is_empty()
            && self.missing.is_empty()
            && self.edited.is_empty()
            && !self.binder_changed
    }
}

/// A rename or move the watcher saw while the Project was open (step 2). Paths are Project-relative
/// with `/` separators. A Folder's hint carries everything under it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RenameHint {
    pub from: String,
    pub to: String,
}

impl Project {
    /// What the reconcile that ran when this Project opened changed.
    pub fn open_report(&self) -> &ReconcileReport {
        &self.report
    }

    /// Reconciles the disk with the Binder.
    pub fn reconcile(&mut self) -> Result<ReconcileReport, CoreError> {
        self.reconcile_with(&[])
    }

    /// [`Project::reconcile`] with the renames the watcher saw, which step 2 applies.
    pub fn reconcile_with(&mut self, hints: &[RenameHint]) -> Result<ReconcileReport, CoreError> {
        let outcome = Run::new(self, hints)?.finish()?;
        let binder_changed = outcome.binder != self.binder;
        let mut report = outcome.report;
        report.binder_changed = binder_changed;

        if binder_changed {
            let before = (self.binder.clone(), self.index.clone());
            self.binder = outcome.binder;
            self.index = outcome.index;
            if let Err(err) = self.write_binder() {
                (self.binder, self.index) = before;
                return Err(err);
            }
        } else {
            self.index = outcome.index;
        }
        if Index::load(&self.lazuli_dir()).as_ref() != Some(&self.index) {
            self.write_index();
        }
        Ok(report)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Step {
    SamePath,
    Live,
    Returning,
    Hash,
    FolderRename,
    Recreated,
}

struct DiskEntry {
    name: String,
    path: String,
    is_dir: bool,
    parent: Option<usize>,
    section: Section,
    children: Vec<usize>,
}

struct Old {
    id: String,
    path: String,
    is_folder: bool,
    has_children: bool,
    live: bool,
    parent: String,
    index: usize,
    section: Section,
    origin: Option<Origin>,
    extra: Map<String, Value>,
}

struct Outcome {
    binder: Binder,
    index: Index,
    report: ReconcileReport,
}

struct Run<'a> {
    project: &'a Project,
    hints: &'a [RenameHint],
    disk: Vec<DiskEntry>,
    roots: Vec<Vec<usize>>,
    old: Vec<Old>,
    by_path: HashMap<String, usize>,
    disk_old: Vec<Option<(usize, Step)>>,
    old_disk: Vec<Option<usize>>,
    hashes: HashMap<usize, Option<String>>,
    index: Index,
    report: ReconcileReport,
}

impl<'a> Run<'a> {
    fn new(project: &'a Project, hints: &'a [RenameHint]) -> Result<Self, CoreError> {
        let old = collect_old(&project.binder);
        let bound: HashSet<&str> = old
            .iter()
            .filter(|o| o.live)
            .map(|o| o.path.as_str())
            .collect();
        let (disk, roots) = scan(project, &bound)?;
        let by_path = disk
            .iter()
            .enumerate()
            .map(|(i, e)| (e.path.clone(), i))
            .collect();
        let (disk_len, old_len) = (disk.len(), old.len());
        Ok(Run {
            project,
            hints,
            disk,
            roots,
            old,
            by_path,
            disk_old: vec![None; disk_len],
            old_disk: vec![None; old_len],
            hashes: HashMap::new(),
            index: project.index.clone(),
            report: ReconcileReport::default(),
        })
    }

    fn assign(&mut self, disk: usize, old: usize, step: Step) {
        self.disk_old[disk] = Some((old, step));
        self.old_disk[old] = Some(disk);
    }

    fn hash(&mut self, disk: usize) -> Option<String> {
        if let Some(found) = self.hashes.get(&disk) {
            return found.clone();
        }
        let hash = fs::read(self.project.root.join(&self.disk[disk].path))
            .ok()
            .map(|bytes| hash_bytes(&bytes));
        self.hashes.insert(disk, hash.clone());
        hash
    }

    fn finish(mut self) -> Result<Outcome, CoreError> {
        self.step_same_path();
        self.step_live_renames();
        self.step_returning();
        self.step_hash();
        self.step_folder_rename();
        self.step_recreate_empty();
        let ids = self.step_new_ids();
        self.step_outside_edits();
        Ok(self.build(ids))
    }

    // Step 1.
    fn step_same_path(&mut self) {
        for oi in 0..self.old.len() {
            if !self.old[oi].live {
                continue;
            }
            if let Some(&di) = self.by_path.get(&self.old[oi].path) {
                if self.disk[di].is_dir == self.old[oi].is_folder && self.disk_old[di].is_none() {
                    self.assign(di, oi, Step::SamePath);
                }
            }
        }
    }

    // Step 2.
    fn step_live_renames(&mut self) {
        for hint in self.hints {
            let prefix = format!("{}/", hint.from);
            for oi in 0..self.old.len() {
                if !self.old[oi].live || self.old_disk[oi].is_some() {
                    continue;
                }
                let target = if self.old[oi].path == hint.from {
                    hint.to.clone()
                } else if let Some(rest) = self.old[oi].path.strip_prefix(&prefix) {
                    format!("{}/{rest}", hint.to)
                } else {
                    continue;
                };
                if let Some(&di) = self.by_path.get(&target) {
                    if self.disk[di].is_dir == self.old[oi].is_folder && self.disk_old[di].is_none()
                    {
                        self.assign(di, oi, Step::Live);
                    }
                }
            }
        }
    }

    // Step 3.
    fn step_returning(&mut self) {
        for oi in 0..self.old.len() {
            if self.old[oi].live || self.old_disk[oi].is_some() {
                continue;
            }
            if let Some(&di) = self.by_path.get(&self.old[oi].path) {
                if self.disk_old[di].is_none() {
                    self.assign(di, oi, Step::Returning);
                }
            }
        }
    }

    // Step 4.
    fn step_hash(&mut self) {
        let mut vanished: HashMap<String, Vec<usize>> = HashMap::new();
        for oi in 0..self.old.len() {
            if self.old_disk[oi].is_none() && !self.old[oi].is_folder {
                if let Some(hash) = self.index.get(&self.old[oi].id) {
                    vanished.entry(hash.to_string()).or_default().push(oi);
                }
            }
        }
        let empty = hash_bytes(b"");
        let mut fresh: HashMap<String, Vec<usize>> = HashMap::new();
        for di in 0..self.disk.len() {
            if self.disk_old[di].is_none() && !self.disk[di].is_dir {
                if let Some(hash) = self.hash(di) {
                    if hash != empty {
                        fresh.entry(hash).or_default().push(di);
                    }
                }
            }
        }
        let mut pairs: Vec<(usize, usize)> = Vec::new();
        for (hash, olds) in &vanished {
            if let (&[oi], Some(&[di])) = (olds.as_slice(), fresh.get(hash).map(Vec::as_slice)) {
                pairs.push((di, oi));
            }
        }
        pairs.sort_unstable();
        for (di, oi) in pairs {
            self.assign(di, oi, Step::Hash);
        }
    }

    // Step 5.
    fn step_folder_rename(&mut self) {
        let by_id: HashMap<String, usize> = self
            .old
            .iter()
            .enumerate()
            .map(|(i, o)| (o.id.clone(), i))
            .collect();
        let mut levels: Vec<Vec<usize>> = Vec::new();
        for di in 0..self.disk.len() {
            if self.disk[di].is_dir && self.disk_old[di].is_none() {
                let depth = self.disk[di].path.matches('/').count();
                if levels.len() <= depth {
                    levels.resize(depth + 1, Vec::new());
                }
                levels[depth].push(di);
            }
        }
        for level in levels.iter().rev() {
            let mut claims: Vec<(usize, usize)> = Vec::new();
            for &di in level {
                let mut evidence: Vec<usize> = Vec::new();
                for &child in &self.disk[di].children {
                    let Some((oi, step)) = self.disk_old[child] else {
                        continue;
                    };
                    if !matches!(step, Step::Hash | Step::FolderRename) {
                        continue;
                    }
                    if let Some(&parent) = by_id.get(&self.old[oi].parent) {
                        let candidate = &self.old[parent];
                        if candidate.is_folder && self.old_disk[parent].is_none() {
                            evidence.push(parent);
                        }
                    }
                }
                evidence.sort_unstable();
                evidence.dedup();
                if let [only] = evidence[..] {
                    claims.push((di, only));
                }
            }
            for &(di, oi) in &claims {
                if claims.iter().filter(|(_, other)| *other == oi).count() == 1 {
                    self.assign(di, oi, Step::FolderRename);
                }
            }
        }
    }

    // Step 7. Step 8 is the leftover in `build`.
    fn step_recreate_empty(&mut self) {
        let by_id: HashMap<String, usize> = self
            .old
            .iter()
            .enumerate()
            .map(|(i, o)| (o.id.clone(), i))
            .collect();
        for oi in 0..self.old.len() {
            let item = &self.old[oi];
            if !item.live
                || self.old_disk[oi].is_some()
                || !item.is_folder
                || item.has_children
                || self.index.get(&item.id).is_some()
            {
                continue;
            }
            let (parent_disk, parent_path) = match by_id.get(&item.parent) {
                Some(&parent) => match self.old_disk[parent] {
                    Some(di) => (Some(di), self.disk[di].path.clone()),
                    None => continue,
                },
                None => (None, item.section.dir_name().to_string()),
            };
            let path = format!("{parent_path}/{}", last_name(&item.path));
            if self.by_path.contains_key(&path) {
                continue;
            }
            if fs::create_dir(self.project.root.join(&path)).is_err() {
                continue;
            }
            let di = self.disk.len();
            self.disk.push(DiskEntry {
                name: last_name(&path).to_string(),
                path: path.clone(),
                is_dir: true,
                parent: parent_disk,
                section: self.old[oi].section,
                children: Vec::new(),
            });
            self.disk_old.push(None);
            self.by_path.insert(path.clone(), di);
            match parent_disk {
                Some(p) => self.disk[p].children.push(di),
                None => self.roots[section_slot(self.old[oi].section)].push(di),
            }
            self.assign(di, oi, Step::Recreated);
            self.report.recreated.push(Change {
                id: self.old[oi].id.clone(),
                path,
            });
        }
    }

    // Step 6: ids for everything still unmatched, parents before children.
    fn step_new_ids(&mut self) -> Vec<Option<String>> {
        let mut used: HashSet<String> = self.project.binder.all_ids().into_iter().collect();
        let mut ids: Vec<Option<String>> = vec![None; self.disk.len()];
        for di in self.walk_order() {
            if self.disk_old[di].is_none() {
                let id = loop {
                    let id = ulid::Ulid::generate().to_string();
                    if used.insert(id.clone()) && self.index.get(&id).is_none() {
                        break id;
                    }
                };
                self.report.added.push(Change {
                    id: id.clone(),
                    path: self.disk[di].path.clone(),
                });
                ids[di] = Some(id);
            }
        }
        ids
    }

    // Step 9.
    fn step_outside_edits(&mut self) {
        for di in self.walk_order() {
            if self.disk[di].is_dir {
                continue;
            }
            let Some((oi, step)) = self.disk_old[di] else {
                continue;
            };
            let id = self.old[oi].id.clone();
            let Some(now) = self.hash(di) else { continue };
            match step {
                Step::SamePath | Step::Live => match self.index.get(&id) {
                    Some(known) if known == now => {}
                    Some(_) => {
                        self.report.edited.push(Change {
                            id: id.clone(),
                            path: self.disk[di].path.clone(),
                        });
                        self.index.set(&id, now);
                    }
                    None => self.index.set(&id, now),
                },
                Step::Returning => self.index.set(&id, now),
                Step::Hash | Step::FolderRename | Step::Recreated => {}
            }
        }
    }

    fn walk_order(&self) -> Vec<usize> {
        fn visit(
            disk: &[DiskEntry],
            list: &[usize],
            sorted: &dyn Fn(&[usize]) -> Vec<usize>,
            out: &mut Vec<usize>,
        ) {
            for di in sorted(list) {
                out.push(di);
                visit(disk, &disk[di].children, sorted, out);
            }
        }
        let sorted = |list: &[usize]| {
            let mut list = list.to_vec();
            list.sort_by(|a, b| name_order(&self.disk[*a].name, &self.disk[*b].name));
            list
        };
        let mut out = Vec::new();
        for slot in 0..Section::ALL.len() {
            visit(&self.disk, &self.roots[slot], &sorted, &mut out);
        }
        out
    }

    fn build(mut self, ids: Vec<Option<String>>) -> Outcome {
        for di in self.walk_order() {
            if self.disk_old[di].is_none() && !self.disk[di].is_dir {
                if let (Some(id), Some(hash)) = (ids[di].clone(), self.hash(di)) {
                    self.index.set(&id, hash);
                }
            }
        }

        let mut renamed = Vec::new();
        let mut returned = Vec::new();
        for di in self.walk_order() {
            if let Some((oi, step)) = self.disk_old[di] {
                let old = &self.old[oi];
                match step {
                    Step::Live | Step::Hash | Step::FolderRename => renamed.push(Renamed {
                        id: old.id.clone(),
                        from: old.path.clone(),
                        to: self.disk[di].path.clone(),
                    }),
                    Step::Returning => returned.push(Change {
                        id: old.id.clone(),
                        path: self.disk[di].path.clone(),
                    }),
                    Step::SamePath | Step::Recreated => {}
                }
            }
        }
        self.report.renamed = renamed;
        self.report.returned = returned;

        let mut missing: Vec<MissingItem> = Vec::new();
        for (oi, old) in self.old.iter().enumerate() {
            if self.old_disk[oi].is_some() {
                continue;
            }
            if old.live {
                self.report.missing.push(Change {
                    id: old.id.clone(),
                    path: old.path.clone(),
                });
            }
            missing.push(MissingItem {
                id: old.id.clone(),
                path: old.path.clone(),
                parent: old.parent.clone(),
                index: old.index,
                extra: if old.live {
                    Map::new()
                } else {
                    old.extra.clone()
                },
            });
        }
        let (kept, fresh): (Vec<_>, Vec<_>) = {
            let live_ids: HashSet<&str> = self
                .old
                .iter()
                .filter(|o| o.live)
                .map(|o| o.id.as_str())
                .collect();
            missing
                .into_iter()
                .partition(|m| !live_ids.contains(m.id.as_str()))
        };
        let mut missing_all = kept;
        missing_all.extend(fresh);

        let mut binder = Binder {
            missing: missing_all,
            extra: self.project.binder.extra.clone(),
            ..Binder::default()
        };
        for section in Section::ALL {
            let list = self.build_list(&self.roots[section_slot(section)], section.key(), &ids);
            match section {
                Section::Manuscript => binder.manuscript = list,
                Section::Research => binder.research = list,
                Section::Trash => binder.trash = list,
            }
        }
        Outcome {
            binder,
            index: self.index,
            report: self.report,
        }
    }

    fn build_list(
        &self,
        children: &[usize],
        parent_key: &str,
        ids: &[Option<String>],
    ) -> Vec<Node> {
        let mut base: Vec<(usize, Node)> = Vec::new();
        let mut inserts: Vec<(usize, Node)> = Vec::new();
        let mut appended: Vec<Node> = Vec::new();

        let mut order = children.to_vec();
        order.sort_by(|a, b| name_order(&self.disk[*a].name, &self.disk[*b].name));
        for di in order {
            let entry = &self.disk[di];
            let (id, origin, extra, place, step) = match self.disk_old[di] {
                Some((oi, step)) => {
                    let old = &self.old[oi];
                    (
                        old.id.clone(),
                        old.origin.clone(),
                        old.extra.clone(),
                        Some((old.parent.as_str(), old.index)),
                        Some(step),
                    )
                }
                None => (
                    ids[di].clone().unwrap_or_default(),
                    None,
                    Map::new(),
                    None,
                    None,
                ),
            };
            let node = Node {
                id: id.clone(),
                name: entry.name.clone(),
                children: entry
                    .is_dir
                    .then(|| self.build_list(&entry.children, &id, ids)),
                origin,
                extra,
            };
            match (place, step) {
                (Some((parent, index)), Some(step)) if parent == parent_key => match step {
                    Step::SamePath | Step::Live | Step::Recreated => base.push((index, node)),
                    Step::Returning | Step::Hash | Step::FolderRename => {
                        inserts.push((index, node))
                    }
                },
                _ => appended.push(node),
            }
        }
        base.sort_by_key(|(index, _)| *index);
        inserts.sort_by_key(|(index, _)| *index);
        let mut list: Vec<Node> = base.into_iter().map(|(_, node)| node).collect();
        for (index, node) in inserts {
            let at = index.min(list.len());
            list.insert(at, node);
        }
        list.extend(appended);
        list
    }
}

fn section_slot(section: Section) -> usize {
    Section::ALL
        .iter()
        .position(|s| *s == section)
        .unwrap_or_default()
}

fn last_name(path: &str) -> &str {
    path.rsplit('/').next().unwrap_or(path)
}

fn name_order(a: &str, b: &str) -> std::cmp::Ordering {
    names::fold(a).cmp(&names::fold(b)).then_with(|| a.cmp(b))
}

fn collect_old(binder: &Binder) -> Vec<Old> {
    fn walk(list: &[Node], section: Section, parent: &str, prefix: &str, out: &mut Vec<Old>) {
        for (index, node) in list.iter().enumerate() {
            let path = format!("{prefix}/{}", node.name);
            out.push(Old {
                id: node.id.clone(),
                path: path.clone(),
                is_folder: node.children.is_some(),
                has_children: node.children.as_ref().is_some_and(|c| !c.is_empty()),
                live: true,
                parent: parent.to_string(),
                index,
                section,
                origin: node.origin.clone(),
                extra: node.extra.clone(),
            });
            if let Some(children) = &node.children {
                walk(children, section, &node.id, &path, out);
            }
        }
    }
    let mut out = Vec::new();
    for section in Section::ALL {
        walk(
            binder.list(section),
            section,
            section.key(),
            section.dir_name(),
            &mut out,
        );
    }
    let parents: HashSet<&str> = binder.missing.iter().map(|m| m.parent.as_str()).collect();
    for item in &binder.missing {
        let section = Section::ALL
            .into_iter()
            .find(|s| item.path.split('/').next() == Some(s.dir_name()))
            .unwrap_or(Section::Manuscript);
        out.push(Old {
            id: item.id.clone(),
            path: item.path.clone(),
            is_folder: parents.contains(item.id.as_str()),
            has_children: false,
            live: false,
            parent: item.parent.clone(),
            index: item.index,
            section,
            origin: None,
            extra: item.extra.clone(),
        });
    }
    out
}

fn scan(
    project: &Project,
    bound: &HashSet<&str>,
) -> Result<(Vec<DiskEntry>, Vec<Vec<usize>>), CoreError> {
    fn read(
        project: &Project,
        dir_path: &str,
        parent: Option<usize>,
        section: Section,
        bound: &HashSet<&str>,
        disk: &mut Vec<DiskEntry>,
    ) -> Result<Vec<usize>, CoreError> {
        let mut found = Vec::new();
        let folder_text = parent.map(|p| names::fold(&format!("{}.md", disk[p].name)));
        for entry in fs::read_dir(project.root.join(dir_path))?.flatten() {
            let Ok(name) = entry.file_name().into_string() else {
                continue;
            };
            if name.starts_with('.') {
                continue;
            }
            let is_dir = entry.file_type().map(|t| t.is_dir()).unwrap_or(false);
            let path = format!("{dir_path}/{name}");
            if !is_dir
                && folder_text.as_deref() == Some(names::fold(&name).as_str())
                && !bound.contains(path.as_str())
            {
                continue;
            }
            found.push((name, path, is_dir));
        }
        found.sort_by(|a, b| name_order(&a.0, &b.0));
        let mut indexes = Vec::new();
        for (name, path, is_dir) in found {
            let di = disk.len();
            disk.push(DiskEntry {
                name,
                path: path.clone(),
                is_dir,
                parent,
                section,
                children: Vec::new(),
            });
            if is_dir {
                let children = read(project, &path, Some(di), section, bound, disk)?;
                disk[di].children = children;
            }
            indexes.push(di);
        }
        Ok(indexes)
    }

    let mut disk = Vec::new();
    let mut roots = Vec::new();
    for section in Section::ALL {
        fs::create_dir_all(project.root.join(section.dir_name()))?;
        roots.push(read(
            project,
            section.dir_name(),
            None,
            section,
            bound,
            &mut disk,
        )?);
    }
    Ok((disk, roots))
}
