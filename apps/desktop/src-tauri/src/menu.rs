//! The menu bar as data. `docs/v010-scope.md` has the table this mirrors; the Tauri side (`host`) builds
//! real menu items from it and the shell runs the handlers.

use crate::dto::{MenuDto, MenuItemDto, MenuRowDto, MenuStateDto, ThemeDto};
use lazuli_core::events::MenuAction;

/// Prefix of the ids of the dynamic Open Recent items; the rest is the position in the recents list.
pub const RECENT_PREFIX: &str = "open_recent:";

/// Labels of the two submenus.
pub const RECENT_LABEL: &str = "Open Recent";
pub const THEME_LABEL: &str = "Theme";

/// Items the webview handles on its own (clipboard), built as the OS's predefined items.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Native {
    Cut,
    Copy,
    Paste,
}

/// What choosing an item does.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Handler {
    /// Sends `menu { action }` to the focused window for the UI to handle.
    Ui(MenuAction),
    NewProject,
    OpenProject,
    CloseWindow,
    Quit,
    Theme(ThemeDto),
    ZoomIn,
    ZoomOut,
    ZoomReset,
    About,
    Shortcuts,
    Native(Native),
}

/// One menu item.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Item {
    pub id: &'static str,
    pub label: &'static str,
    /// `CmdOrCtrl` means Cmd on macOS and Ctrl elsewhere.
    pub accelerator: Option<&'static str>,
    pub handler: Handler,
    /// Disabled while the focused window shows the start screen.
    pub needs_project: bool,
}

/// One row of a menu.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Row {
    Item(Item),
    Separator,
    /// The Open Recent submenu; its items come from the recents list.
    Recent,
    /// The Theme submenu; its items are checkable.
    Theme(&'static [Item]),
}

/// A top-level menu.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Menu {
    pub label: &'static str,
    pub rows: &'static [Row],
}

const fn item(
    id: &'static str,
    label: &'static str,
    accelerator: Option<&'static str>,
    handler: Handler,
    needs_project: bool,
) -> Row {
    Row::Item(Item {
        id,
        label,
        accelerator,
        handler,
        needs_project,
    })
}

const fn theme(id: &'static str, label: &'static str, which: ThemeDto) -> Item {
    Item {
        id,
        label,
        accelerator: None,
        handler: Handler::Theme(which),
        needs_project: false,
    }
}

const THEMES: &[Item] = &[
    theme("theme_system", "System", ThemeDto::System),
    theme("theme_light", "Light", ThemeDto::Light),
    theme("theme_dark", "Dark", ThemeDto::Dark),
];

use Handler::{Native as Nat, Ui};

const FILE: &[Row] = &[
    item(
        "new_project",
        "New Project…",
        Some("CmdOrCtrl+Alt+N"),
        Handler::NewProject,
        false,
    ),
    item(
        "open_project",
        "Open Project…",
        Some("CmdOrCtrl+O"),
        Handler::OpenProject,
        false,
    ),
    Row::Recent,
    Row::Separator,
    item(
        "new_document",
        "New Document",
        Some("CmdOrCtrl+N"),
        Ui(MenuAction::NewDocument),
        true,
    ),
    item(
        "new_folder",
        "New Folder",
        Some("CmdOrCtrl+Shift+N"),
        Ui(MenuAction::NewFolder),
        true,
    ),
    Row::Separator,
    item(
        "save",
        "Save",
        Some("CmdOrCtrl+S"),
        Ui(MenuAction::Save),
        true,
    ),
    Row::Separator,
    item(
        "close_window",
        "Close Window",
        Some("CmdOrCtrl+W"),
        Handler::CloseWindow,
        false,
    ),
    item("quit", "Quit", Some("CmdOrCtrl+Q"), Handler::Quit, false),
];

const EDIT: &[Row] = &[
    item(
        "undo",
        "Undo",
        Some("CmdOrCtrl+Z"),
        Ui(MenuAction::Undo),
        true,
    ),
    item(
        "redo",
        "Redo",
        Some("CmdOrCtrl+Shift+Z"),
        Ui(MenuAction::Redo),
        true,
    ),
    Row::Separator,
    item("cut", "Cut", Some("CmdOrCtrl+X"), Nat(Native::Cut), false),
    item(
        "copy",
        "Copy",
        Some("CmdOrCtrl+C"),
        Nat(Native::Copy),
        false,
    ),
    item(
        "paste",
        "Paste",
        Some("CmdOrCtrl+V"),
        Nat(Native::Paste),
        false,
    ),
    Row::Separator,
    item(
        "find",
        "Find",
        Some("CmdOrCtrl+F"),
        Ui(MenuAction::Find),
        true,
    ),
    item(
        "replace",
        "Replace",
        Some("CmdOrCtrl+H"),
        Ui(MenuAction::Replace),
        true,
    ),
    Row::Separator,
    item("rename", "Rename", Some("F2"), Ui(MenuAction::Rename), true),
    item(
        "move_to_trash",
        "Move to Trash",
        None,
        Ui(MenuAction::MoveToTrash),
        true,
    ),
    Row::Separator,
    item(
        "empty_trash",
        "Empty Trash…",
        None,
        Ui(MenuAction::EmptyTrash),
        true,
    ),
];

const VIEW: &[Row] = &[
    item(
        "focus_mode",
        "Focus mode",
        Some("F11"),
        Ui(MenuAction::FocusMode),
        true,
    ),
    item(
        "hide_binder",
        "Hide Binder",
        Some("CmdOrCtrl+\\"),
        Ui(MenuAction::HideBinder),
        true,
    ),
    Row::Separator,
    Row::Theme(THEMES),
    Row::Separator,
    item(
        "zoom_in",
        "Zoom in",
        Some("CmdOrCtrl+="),
        Handler::ZoomIn,
        false,
    ),
    item(
        "zoom_out",
        "Zoom out",
        Some("CmdOrCtrl+-"),
        Handler::ZoomOut,
        false,
    ),
    item(
        "zoom_reset",
        "Actual size",
        Some("CmdOrCtrl+0"),
        Handler::ZoomReset,
        false,
    ),
];

const HELP: &[Row] = &[
    item(
        "shortcuts",
        "Keyboard Shortcuts",
        None,
        Handler::Shortcuts,
        false,
    ),
    item("about", "About Lazuli", None, Handler::About, false),
];

/// The menu bar, in order.
pub const MENUS: &[Menu] = &[
    Menu {
        label: "File",
        rows: FILE,
    },
    Menu {
        label: "Edit",
        rows: EDIT,
    },
    Menu {
        label: "View",
        rows: VIEW,
    },
    Menu {
        label: "Help",
        rows: HELP,
    },
];

/// Every fixed item (the Theme choices included, the recents not), in menu order.
pub fn items() -> impl Iterator<Item = Item> {
    MENUS.iter().flat_map(|m| {
        m.rows.iter().flat_map(|row| -> Vec<Item> {
            match row {
                Row::Item(i) => vec![*i],
                Row::Theme(list) => list.to_vec(),
                Row::Separator | Row::Recent => Vec::new(),
            }
        })
    })
}

/// The item with this id.
pub fn find(id: &str) -> Option<Item> {
    items().find(|i| i.id == id)
}

/// The position in the recents list an Open Recent id stands for.
pub fn recent_index(id: &str) -> Option<usize> {
    id.strip_prefix(RECENT_PREFIX)?.parse().ok()
}

fn item_dto(item: &Item) -> MenuItemDto {
    MenuItemDto {
        id: item.id.to_string(),
        label: item.label.to_string(),
        accelerator: item.accelerator.map(str::to_string),
        needs_project: item.needs_project,
        native: matches!(item.handler, Handler::Native(_)),
    }
}

/// The menu bar the page draws, from the same table the macOS menu is built from.
pub fn table() -> Vec<MenuDto> {
    MENUS
        .iter()
        .map(|menu| MenuDto {
            label: menu.label.to_string(),
            rows: menu
                .rows
                .iter()
                .map(|row| match row {
                    Row::Item(item) => MenuRowDto::Item {
                        item: item_dto(item),
                    },
                    Row::Separator => MenuRowDto::Separator,
                    Row::Recent => MenuRowDto::Recent {
                        label: RECENT_LABEL.to_string(),
                    },
                    Row::Theme(items) => MenuRowDto::Theme {
                        label: THEME_LABEL.to_string(),
                        items: items.iter().map(item_dto).collect(),
                    },
                })
                .collect(),
        })
        .collect()
}

/// The id of the Open Recent item at `index`.
pub fn recent_id(index: usize) -> String {
    format!("{RECENT_PREFIX}{index}")
}

/// One entry of the Open Recent submenu.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Recent {
    pub label: String,
    pub path: String,
}

/// What the menu shows right now: which items are enabled, the Theme tick and the recents.
#[derive(Debug, Clone, PartialEq)]
pub struct MenuState {
    /// The focused window holds a Project.
    pub has_project: bool,
    pub theme: ThemeDto,
    pub recents: Vec<Recent>,
}

impl From<&MenuState> for MenuStateDto {
    fn from(state: &MenuState) -> Self {
        MenuStateDto {
            has_project: state.has_project,
            theme: state.theme,
            recents: state.recents.iter().map(|r| r.label.clone()).collect(),
        }
    }
}

impl MenuState {
    pub fn enabled(&self, item: &Item) -> bool {
        self.has_project || !item.needs_project
    }
}

/// Labels for the recents: the folder name, or the whole path when two folders share a name.
pub fn recent_entries(paths: &[String]) -> Vec<Recent> {
    let name = |p: &str| {
        std::path::Path::new(p)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| p.to_string())
    };
    paths
        .iter()
        .map(|p| {
            let short = name(p);
            let clash = paths.iter().filter(|q| name(q) == short).count() > 1;
            Recent {
                label: if clash { p.clone() } else { short },
                path: p.clone(),
            }
        })
        .collect()
}
