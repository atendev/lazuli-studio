//! Builds the real menu bar from the [`crate::menu`] table and keeps it in step with the shell.

use crate::dto::ThemeDto;
use crate::menu::{self, Handler, Item, MenuState, Native, Recent, Row};
use std::sync::Mutex;
use tauri::menu::{
    CheckMenuItem, Menu, MenuItem, MenuItemKind, PredefinedMenuItem, Submenu, SubmenuBuilder,
};
use tauri::{AppHandle, Wry};

/// The items whose state changes while the app runs.
pub struct MenuHandles {
    items: Vec<(Item, MenuItem<Wry>)>,
    themes: Vec<(ThemeDto, CheckMenuItem<Wry>)>,
    recent: Submenu<Wry>,
    shown_recents: Mutex<Option<Vec<Recent>>>,
}

fn item_of(app: &AppHandle, item: &Item) -> tauri::Result<MenuItem<Wry>> {
    MenuItem::with_id(app, item.id, item.label, true, item.accelerator)
}

fn native_of(app: &AppHandle, item: &Item, kind: Native) -> tauri::Result<PredefinedMenuItem<Wry>> {
    match kind {
        Native::Cut => PredefinedMenuItem::cut(app, Some(item.label)),
        Native::Copy => PredefinedMenuItem::copy(app, Some(item.label)),
        Native::Paste => PredefinedMenuItem::paste(app, Some(item.label)),
    }
}

/// Builds the menu bar and the handles that update it.
pub fn build(app: &AppHandle) -> tauri::Result<(Menu<Wry>, MenuHandles)> {
    let mut items = Vec::new();
    let mut themes = Vec::new();
    let mut recent = None;
    let mut bar = Vec::new();
    for top in menu::MENUS {
        let mut sub = SubmenuBuilder::new(app, top.label);
        for row in top.rows {
            match row {
                Row::Separator => sub = sub.separator(),
                Row::Item(item) => match item.handler {
                    Handler::Native(kind) => sub = sub.item(&native_of(app, item, kind)?),
                    _ => {
                        let built = item_of(app, item)?;
                        sub = sub.item(&built);
                        items.push((*item, built));
                    }
                },
                Row::Recent => {
                    let submenu = Submenu::with_id(app, "open_recent", menu::RECENT_LABEL, true)?;
                    sub = sub.item(&submenu);
                    recent = Some(submenu);
                }
                Row::Theme(list) => {
                    let submenu = Submenu::with_id(app, "theme", menu::THEME_LABEL, true)?;
                    for item in *list {
                        let Handler::Theme(which) = item.handler else {
                            continue;
                        };
                        let check = CheckMenuItem::with_id(
                            app,
                            item.id,
                            item.label,
                            true,
                            false,
                            None::<&str>,
                        )?;
                        submenu.append(&check)?;
                        themes.push((which, check));
                    }
                    sub = sub.item(&submenu);
                }
            }
        }
        bar.push(sub.build()?);
    }
    let refs: Vec<&dyn tauri::menu::IsMenuItem<Wry>> = bar
        .iter()
        .map(|s| s as &dyn tauri::menu::IsMenuItem<Wry>)
        .collect();
    let menu = Menu::with_items(app, &refs)?;
    let recent = recent.expect("the menu table has an Open Recent row");
    Ok((
        menu,
        MenuHandles {
            items,
            themes,
            recent,
            shown_recents: Mutex::new(None),
        },
    ))
}

impl MenuHandles {
    /// Makes the menu show `state`.
    pub fn apply(&self, app: &AppHandle, state: &MenuState) -> tauri::Result<()> {
        for (item, handle) in &self.items {
            handle.set_enabled(state.enabled(item))?;
        }
        for (which, check) in &self.themes {
            check.set_checked(*which == state.theme)?;
        }
        let mut shown = self.shown_recents.lock().unwrap_or_else(|e| e.into_inner());
        if shown.as_ref() != Some(&state.recents) {
            for old in self.recent.items()? {
                match old {
                    MenuItemKind::MenuItem(i) => self.recent.remove(&i)?,
                    MenuItemKind::Check(i) => self.recent.remove(&i)?,
                    MenuItemKind::Submenu(i) => self.recent.remove(&i)?,
                    MenuItemKind::Predefined(i) => self.recent.remove(&i)?,
                    MenuItemKind::Icon(i) => self.recent.remove(&i)?,
                }
            }
            if state.recents.is_empty() {
                let none =
                    MenuItem::with_id(app, "no_recent", "No recent Projects", false, None::<&str>)?;
                self.recent.append(&none)?;
            }
            for (index, recent) in state.recents.iter().enumerate() {
                let entry = MenuItem::with_id(
                    app,
                    menu::recent_id(index),
                    &recent.label,
                    true,
                    None::<&str>,
                )?;
                self.recent.append(&entry)?;
            }
            *shown = Some(state.recents.clone());
        }
        Ok(())
    }
}
