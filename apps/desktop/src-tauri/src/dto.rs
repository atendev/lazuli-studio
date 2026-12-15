//! The shapes the UI sees. They mirror the core's serde output so `bindings.ts` is typed without a
//! Tauri or specta dependency in `lazuli-core`. Keys the core only passes through (`extra`) are left out.

use lazuli_core::app_state::{Prefs, ProjectRestore, RestorePatch, Theme};
use lazuli_core::binder::{Binder, ItemKind, MissingItem, Node, Origin, Parent, Section};
use lazuli_core::document::{Opened, ResolveChoice, ResolveOutcome, SaveOutcome};
use lazuli_core::events::MenuAction;
use lazuli_core::project::{Label, ProjectView, Status};
use lazuli_core::snapshots::SnapshotReason;
use lazuli_core::CoreError;
use serde::{Deserialize, Deserializer, Serialize};
use specta::Type;

pub fn to_u32(value: usize) -> u32 {
    u32::try_from(value).unwrap_or(u32::MAX)
}

/// The same enum as `lazuli_core::CoreError`, for the IPC boundary.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(tag = "kind")]
pub enum CoreErrorDto {
    NotAProject,
    FormatTooNew,
    Damaged,
    NameBlocked,
    NameTaken,
    NotFound,
    NotText,
    Io { message: String },
}

impl From<CoreError> for CoreErrorDto {
    fn from(err: CoreError) -> Self {
        match err {
            CoreError::NotAProject => CoreErrorDto::NotAProject,
            CoreError::FormatTooNew => CoreErrorDto::FormatTooNew,
            CoreError::Damaged => CoreErrorDto::Damaged,
            CoreError::NameBlocked => CoreErrorDto::NameBlocked,
            CoreError::NameTaken => CoreErrorDto::NameTaken,
            CoreError::NotFound => CoreErrorDto::NotFound,
            CoreError::NotText => CoreErrorDto::NotText,
            CoreError::Io { message } => CoreErrorDto::Io { message },
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "lowercase")]
pub enum SectionDto {
    Manuscript,
    Research,
    Trash,
}

impl From<Section> for SectionDto {
    fn from(s: Section) -> Self {
        match s {
            Section::Manuscript => SectionDto::Manuscript,
            Section::Research => SectionDto::Research,
            Section::Trash => SectionDto::Trash,
        }
    }
}

impl From<SectionDto> for Section {
    fn from(s: SectionDto) -> Self {
        match s {
            SectionDto::Manuscript => Section::Manuscript,
            SectionDto::Research => Section::Research,
            SectionDto::Trash => Section::Trash,
        }
    }
}

/// Where a top-level Trash node came from.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct OriginDto {
    pub section: SectionDto,
    pub parent: String,
    pub index: u32,
    pub name: String,
}

impl From<&Origin> for OriginDto {
    fn from(o: &Origin) -> Self {
        OriginDto {
            section: o.section.into(),
            parent: o.parent.clone(),
            index: to_u32(o.index),
            name: o.name.clone(),
        }
    }
}

/// A node of the Binder tree.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct NodeDto {
    pub id: String,
    pub name: String,
    pub children: Option<Vec<NodeDto>>,
    pub origin: Option<OriginDto>,
}

impl From<&Node> for NodeDto {
    fn from(n: &Node) -> Self {
        NodeDto {
            id: n.id.clone(),
            name: n.name.clone(),
            children: n
                .children
                .as_ref()
                .map(|kids| kids.iter().map(NodeDto::from).collect()),
            origin: n.origin.as_ref().map(OriginDto::from),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct MissingItemDto {
    pub id: String,
    pub path: String,
    pub parent: String,
    pub index: u32,
}

impl From<&MissingItem> for MissingItemDto {
    fn from(m: &MissingItem) -> Self {
        MissingItemDto {
            id: m.id.clone(),
            path: m.path.clone(),
            parent: m.parent.clone(),
            index: to_u32(m.index),
        }
    }
}

/// The whole tree: three sections and the Items the last reconcile could not find.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct BinderDto {
    pub manuscript: Vec<NodeDto>,
    pub research: Vec<NodeDto>,
    pub trash: Vec<NodeDto>,
    pub missing: Vec<MissingItemDto>,
}

impl From<&Binder> for BinderDto {
    fn from(b: &Binder) -> Self {
        BinderDto {
            manuscript: b.manuscript.iter().map(NodeDto::from).collect(),
            research: b.research.iter().map(NodeDto::from).collect(),
            trash: b.trash.iter().map(NodeDto::from).collect(),
            missing: b.missing.iter().map(MissingItemDto::from).collect(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct LabelDto {
    pub name: String,
    pub color: Option<String>,
}

impl From<&Label> for LabelDto {
    fn from(l: &Label) -> Self {
        LabelDto {
            name: l.name.clone(),
            color: l.color.clone(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct StatusDto {
    pub name: String,
}

impl From<&Status> for StatusDto {
    fn from(s: &Status) -> Self {
        StatusDto {
            name: s.name.clone(),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct WindowSizeDto {
    pub width: u32,
    pub height: u32,
}

/// What one Project remembers between runs.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRestoreDto {
    pub open_item: Option<String>,
    /// UTF-16 code units into the whole file, frontmatter included.
    pub cursor: Option<u32>,
    pub scroll: Option<f64>,
    pub expanded: Vec<String>,
    pub window: Option<WindowSizeDto>,
    pub binder_width: Option<f64>,
}

impl From<&ProjectRestore> for ProjectRestoreDto {
    fn from(r: &ProjectRestore) -> Self {
        ProjectRestoreDto {
            open_item: r.open_item.clone(),
            cursor: r.cursor.map(|c| u32::try_from(c).unwrap_or(u32::MAX)),
            scroll: r.scroll,
            expanded: r.expanded.clone(),
            window: r.window.map(|w| WindowSizeDto {
                width: w.width,
                height: w.height,
            }),
            binder_width: r.binder_width,
        }
    }
}

/// What a window gets when its Project opens.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct ProjectViewDto {
    pub path: String,
    pub name: String,
    pub format: u32,
    pub labels: Vec<LabelDto>,
    pub statuses: Vec<StatusDto>,
    pub tree: BinderDto,
    pub restore: Option<ProjectRestoreDto>,
}

impl From<&ProjectView> for ProjectViewDto {
    fn from(v: &ProjectView) -> Self {
        ProjectViewDto {
            path: v.path.clone(),
            name: v.name.clone(),
            format: v.format,
            labels: v.labels.iter().map(LabelDto::from).collect(),
            statuses: v.statuses.iter().map(StatusDto::from).collect(),
            tree: BinderDto::from(&v.tree),
            restore: v.restore.as_ref().map(ProjectRestoreDto::from),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "lowercase")]
pub enum ThemeDto {
    System,
    Light,
    Dark,
}

impl From<Theme> for ThemeDto {
    fn from(t: Theme) -> Self {
        match t {
            Theme::System => ThemeDto::System,
            Theme::Light => ThemeDto::Light,
            Theme::Dark => ThemeDto::Dark,
        }
    }
}

impl From<ThemeDto> for Theme {
    fn from(t: ThemeDto) -> Self {
        match t {
            ThemeDto::System => Theme::System,
            ThemeDto::Light => Theme::Light,
            ThemeDto::Dark => Theme::Dark,
        }
    }
}

/// The settings shared by every window.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, Type)]
pub struct PrefsDto {
    pub theme: ThemeDto,
    pub zoom: f64,
}

impl From<&Prefs> for PrefsDto {
    fn from(p: &Prefs) -> Self {
        PrefsDto {
            theme: p.theme.into(),
            zoom: p.zoom,
        }
    }
}

fn double_option<'de, D: Deserializer<'de>>(d: D) -> Result<Option<Option<String>>, D::Error> {
    Option::<String>::deserialize(d).map(Some)
}

/// A change to a Project's restore state. A field left out keeps its value; `openItem: null` clears it.
#[derive(Debug, Clone, PartialEq, Default, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct RestorePatchDto {
    #[serde(default, deserialize_with = "double_option")]
    #[specta(optional, type = Option<String>)]
    pub open_item: Option<Option<String>>,
    #[serde(default)]
    #[specta(optional)]
    pub cursor: Option<u32>,
    #[serde(default)]
    #[specta(optional)]
    pub scroll: Option<f64>,
    #[serde(default)]
    #[specta(optional)]
    pub expanded: Option<Vec<String>>,
    #[serde(default)]
    #[specta(optional)]
    pub binder_width: Option<f64>,
}

impl From<RestorePatchDto> for RestorePatch {
    fn from(p: RestorePatchDto) -> Self {
        RestorePatch {
            open_item: p.open_item,
            cursor: p.cursor.map(u64::from),
            scroll: p.scroll,
            expanded: p.expanded,
            binder_width: p.binder_width,
        }
    }
}

/// What `item_create` makes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum ItemKindDto {
    Document,
    Folder,
}

impl From<ItemKindDto> for ItemKind {
    fn from(k: ItemKindDto) -> Self {
        match k {
            ItemKindDto::Document => ItemKind::Document,
            ItemKindDto::Folder => ItemKind::Folder,
        }
    }
}

/// Where an Item goes: the top of a section, or inside a Folder.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum ParentDto {
    Section(SectionDto),
    Item(String),
}

impl From<ParentDto> for Parent {
    fn from(p: ParentDto) -> Self {
        match p {
            ParentDto::Section(s) => Parent::Section(s.into()),
            ParentDto::Item(id) => Parent::Item(id),
        }
    }
}

/// The result of asking a window to open or create a Project.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum OpenResultDto {
    /// This window now shows the Project.
    Opened { view: Box<ProjectViewDto> },
    /// The Project opened in a window of its own.
    OpenedInNewWindow,
    /// The Project was already open; its window came forward.
    AlreadyOpen,
}

/// A Project that failed to open at launch.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct OpenFailureDto {
    pub path: String,
    pub error: CoreErrorDto,
}

/// A menu item the UI handles itself. Mirrors the core's `MenuAction`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum MenuActionDto {
    Save,
    Undo,
    Redo,
    Find,
    Replace,
    Rename,
    MoveToTrash,
    EmptyTrash,
    NewDocument,
    NewFolder,
    FocusMode,
    HideBinder,
}

impl From<MenuAction> for MenuActionDto {
    fn from(a: MenuAction) -> Self {
        match a {
            MenuAction::Save => MenuActionDto::Save,
            MenuAction::Undo => MenuActionDto::Undo,
            MenuAction::Redo => MenuActionDto::Redo,
            MenuAction::Find => MenuActionDto::Find,
            MenuAction::Replace => MenuActionDto::Replace,
            MenuAction::Rename => MenuActionDto::Rename,
            MenuAction::MoveToTrash => MenuActionDto::MoveToTrash,
            MenuAction::EmptyTrash => MenuActionDto::EmptyTrash,
            MenuAction::NewDocument => MenuActionDto::NewDocument,
            MenuAction::NewFolder => MenuActionDto::NewFolder,
            MenuAction::FocusMode => MenuActionDto::FocusMode,
            MenuAction::HideBinder => MenuActionDto::HideBinder,
        }
    }
}

/// One choosable item of the in-app menu bar.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct MenuItemDto {
    pub id: String,
    pub label: String,
    /// `CmdOrCtrl+Shift+Z` style; `CmdOrCtrl` is Cmd on macOS and Ctrl elsewhere.
    pub accelerator: Option<String>,
    /// Disabled while the window shows the start screen.
    pub needs_project: bool,
    /// The webview's own clipboard item: the page keeps its key to the browser.
    pub native: bool,
}

/// One row of an in-app menu.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum MenuRowDto {
    Item {
        item: MenuItemDto,
    },
    Separator,
    /// The Open Recent submenu, filled from `MenuStateDto.recents`.
    Recent {
        label: String,
    },
    /// The Theme submenu: one radio item each.
    Theme {
        label: String,
        items: Vec<MenuItemDto>,
    },
}

/// A top-level menu of the in-app menu bar.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct MenuDto {
    pub label: String,
    pub rows: Vec<MenuRowDto>,
}

/// What the in-app menu shows for one window right now.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct MenuStateDto {
    /// The window holds a Project, so the items that need one are enabled.
    pub has_project: bool,
    pub theme: ThemeDto,
    /// Labels of the recent Projects, newest first. Item `open_recent:N` opens entry N.
    pub recents: Vec<String>,
}

/// A Document read from disk: its text with `\n` line breaks and the hash of the file bytes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct OpenedDto {
    pub text: String,
    pub hash: String,
}

impl From<Opened> for OpenedDto {
    fn from(o: Opened) -> Self {
        OpenedDto {
            text: o.text,
            hash: o.hash,
        }
    }
}

/// What a save did. A conflict is a normal result, not an error. Mirrors the core's `SaveOutcome`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(tag = "result")]
pub enum SaveOutcomeDto {
    Saved {
        hash: String,
    },
    Unchanged {
        hash: String,
    },
    Merged {
        text: String,
        hash: String,
    },
    Conflict {
        #[serde(rename = "diskText")]
        disk_text: String,
        #[serde(rename = "diskHash")]
        disk_hash: String,
    },
    Missing,
}

impl From<SaveOutcome> for SaveOutcomeDto {
    fn from(o: SaveOutcome) -> Self {
        match o {
            SaveOutcome::Saved { hash } => SaveOutcomeDto::Saved { hash },
            SaveOutcome::Unchanged { hash } => SaveOutcomeDto::Unchanged { hash },
            SaveOutcome::Merged { text, hash } => SaveOutcomeDto::Merged { text, hash },
            SaveOutcome::Conflict {
                disk_text,
                disk_hash,
            } => SaveOutcomeDto::Conflict {
                disk_text,
                disk_hash,
            },
            SaveOutcome::Missing => SaveOutcomeDto::Missing,
        }
    }
}

/// Which side of a File changed outside Lazuli dialog wins.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
pub enum ResolveChoiceDto {
    KeepMine,
    UseDisk,
}

impl From<ResolveChoiceDto> for ResolveChoice {
    fn from(c: ResolveChoiceDto) -> Self {
        match c {
            ResolveChoiceDto::KeepMine => ResolveChoice::KeepMine,
            ResolveChoiceDto::UseDisk => ResolveChoice::UseDisk,
        }
    }
}

/// What `document_resolve` did. Mirrors the core's `ResolveOutcome`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(tag = "result")]
pub enum ResolveOutcomeDto {
    Resolved {
        text: String,
        hash: String,
    },
    Conflict {
        #[serde(rename = "diskText")]
        disk_text: String,
        #[serde(rename = "diskHash")]
        disk_hash: String,
    },
    Missing,
}

impl From<ResolveOutcome> for ResolveOutcomeDto {
    fn from(o: ResolveOutcome) -> Self {
        match o {
            ResolveOutcome::Resolved { text, hash } => ResolveOutcomeDto::Resolved { text, hash },
            ResolveOutcome::Conflict {
                disk_text,
                disk_hash,
            } => ResolveOutcomeDto::Conflict {
                disk_text,
                disk_hash,
            },
            ResolveOutcome::Missing => ResolveOutcomeDto::Missing,
        }
    }
}

/// Why the UI hands the core text only it holds. The core's other reason, `OutsideConflict`, is
/// written by `document_resolve`, so the UI cannot ask for it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
pub enum SnapshotReasonDto {
    CloseAnyway,
    Deleted,
}

impl From<SnapshotReasonDto> for SnapshotReason {
    fn from(r: SnapshotReasonDto) -> Self {
        match r {
            SnapshotReasonDto::CloseAnyway => SnapshotReason::CloseAnyway,
            SnapshotReasonDto::Deleted => SnapshotReason::Deleted,
        }
    }
}
