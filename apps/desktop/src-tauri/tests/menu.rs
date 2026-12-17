//! The menu bar: its table against `docs/v010-scope.md`, and what each item does, driven through the
//! shell with a recording host.

mod common;

use common::{make_project, state_json, ProjectActions};
use lazuli_core::app_state::Theme;
use lazuli_core::binder::DirTrash;
use lazuli_core::events::MenuAction;
use lazuli_core::{CoreError, Event};
use lazuli_desktop_lib::dto::{
    CoreErrorDto, ItemKindDto, OpenFailureDto, ParentDto, SectionDto, ThemeDto,
};
use lazuli_desktop_lib::menu::{self, Handler, MenuState, Native, Row};
use lazuli_desktop_lib::shell::{FlushBoard, Outbox, Shell, ShellEvent, Target, WindowHost};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use tempfile::TempDir;

#[derive(Default)]
struct Fake {
    creates: Mutex<Vec<String>>,
    exits: Mutex<u32>,
    events: Mutex<Vec<(Target, Event)>>,
    /// Where this stand-in for the UI answers `flush_request`; it always saves fine.
    board: OnceLock<Arc<FlushBoard>>,
    shell_events: Mutex<Vec<(Target, ShellEvent)>>,
    states: Mutex<Vec<MenuState>>,
    folder: Mutex<Option<PathBuf>>,
    home: Mutex<Option<PathBuf>>,
    shortcut_windows: Mutex<u32>,
    about_windows: Mutex<u32>,
    edits: Mutex<Vec<(String, Native)>>,
}

impl WindowHost for Fake {
    fn create_window(&self, label: &str, _: &str, _: Option<(u32, u32)>) {
        self.creates.lock().unwrap().push(label.into());
    }
    fn update_window(&self, _: &str, _: &str, _: Option<(u32, u32)>) {}
    fn focus(&self, _: &str) {}
    fn close(&self, _: &str) {}
    fn exit(&self) {
        *self.exits.lock().unwrap() += 1;
    }
    fn pick_folder(&self, _: &str) -> Option<PathBuf> {
        self.folder.lock().unwrap().clone()
    }
    fn home_dir(&self) -> Option<PathBuf> {
        self.home.lock().unwrap().clone()
    }
    fn edit(&self, label: &str, kind: Native) {
        self.edits.lock().unwrap().push((label.into(), kind));
    }
    fn show_about(&self) {
        *self.about_windows.lock().unwrap() += 1;
    }
    fn show_shortcuts(&self) {
        *self.shortcut_windows.lock().unwrap() += 1;
    }
    fn refresh_menu(&self, state: &MenuState) {
        self.states.lock().unwrap().push(state.clone());
    }
}

impl Outbox for Fake {
    fn emit(&self, target: Target, event: Event) {
        if let Event::FlushRequest { token } = event {
            if let Some(board) = self.board.get() {
                board.answer(token, true);
            }
            return;
        }
        self.events.lock().unwrap().push((target, event));
    }
    fn emit_shell(&self, target: Target, event: ShellEvent) {
        self.shell_events.lock().unwrap().push((target, event));
    }
}

impl Fake {
    fn events(&self) -> Vec<(Target, Event)> {
        self.events.lock().unwrap().clone()
    }
    fn shell_events(&self) -> Vec<(Target, ShellEvent)> {
        self.shell_events.lock().unwrap().clone()
    }
    fn last_state(&self) -> MenuState {
        self.states.lock().unwrap().last().cloned().unwrap()
    }
    fn menu_events(&self) -> Vec<(Target, MenuAction)> {
        self.events()
            .into_iter()
            .filter_map(|(t, e)| match e {
                Event::Menu { action } => Some((t, action)),
                _ => None,
            })
            .collect()
    }
}

struct Rig {
    data: TempDir,
    work: TempDir,
    trash: TempDir,
    fake: Arc<Fake>,
    shell: Shell,
}

fn shell_in(data: &Path, trash: &Path) -> (Arc<Fake>, Shell) {
    let fake = Arc::new(Fake::default());
    let shell = Shell::new(
        data,
        fake.clone(),
        fake.clone(),
        Arc::new(DirTrash::new(trash)),
    );
    let _ = fake.board.set(shell.flush_board());
    (fake, shell)
}

fn rig() -> Rig {
    let data = TempDir::new().unwrap();
    let work = TempDir::new().unwrap();
    let trash = TempDir::new().unwrap();
    let (fake, shell) = shell_in(data.path(), trash.path());
    Rig {
        data,
        work,
        trash,
        fake,
        shell,
    }
}

// ---- the table -----------------------------------------------------------------------------------

struct DocRow {
    menu: String,
    item: String,
    shortcut: Option<String>,
    handled: String,
    project: bool,
}

/// The rows of the menu table in `docs/v010-scope.md`.
fn doc_rows() -> Vec<DocRow> {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../docs/v010-scope.md");
    let text = std::fs::read_to_string(path).unwrap();
    text.lines()
        .filter(|l| {
            l.starts_with("| File |")
                || l.starts_with("| Edit |")
                || l.starts_with("| View |")
                || l.starts_with("| Help |")
        })
        .map(|l| {
            let inner = l.trim().trim_start_matches('|').trim_end_matches('|');
            let cells: Vec<String> = inner.split('|').map(|c| c.trim().to_string()).collect();
            assert_eq!(cells.len(), 5, "bad row: {l}");
            DocRow {
                menu: cells[0].clone(),
                item: cells[1].clone(),
                shortcut: Some(cells[2].clone()).filter(|s| !s.is_empty()),
                handled: cells[3].clone(),
                project: cells[4] == "project",
            }
        })
        .collect()
}

fn handled_by(handler: Handler, id: &str) -> String {
    match handler {
        Handler::Ui(_) => format!("menu: {id}"),
        Handler::Native(_) => "native".to_string(),
        _ => format!("rust: {id}"),
    }
}

/// The model flattened to the same shape as the doc rows: (menu, item, shortcut, handled by, project).
fn model_rows() -> Vec<(String, String, Option<String>, String, bool)> {
    let mut rows = Vec::new();
    for top in menu::MENUS {
        for row in top.rows {
            match row {
                Row::Separator => {}
                Row::Recent => rows.push((
                    top.label.to_string(),
                    "Open Recent".to_string(),
                    None,
                    "rust: open_recent".to_string(),
                    false,
                )),
                Row::Item(i) => rows.push((
                    top.label.to_string(),
                    i.label.trim_end_matches('…').to_string(),
                    i.accelerator.map(String::from),
                    handled_by(i.handler, i.id),
                    i.needs_project,
                )),
                Row::Theme(list) => {
                    for i in *list {
                        rows.push((
                            top.label.to_string(),
                            format!("Theme > {}", i.label),
                            None,
                            handled_by(i.handler, i.id),
                            i.needs_project,
                        ));
                    }
                }
            }
        }
    }
    rows
}

#[test]
fn the_menu_model_matches_the_scope_table_in_order() {
    let from_doc: Vec<_> = doc_rows()
        .into_iter()
        .map(|r| (r.menu, r.item, r.shortcut, r.handled, r.project))
        .collect();
    assert!(from_doc.len() > 20);
    assert_eq!(model_rows(), from_doc);
}

#[test]
fn the_ui_actions_in_the_table_are_the_ones_the_core_defines() {
    let mut actions: Vec<String> = menu::items()
        .filter_map(|i| match i.handler {
            Handler::Ui(a) => Some(
                serde_json::to_value(a)
                    .unwrap()
                    .as_str()
                    .unwrap()
                    .to_string(),
            ),
            _ => None,
        })
        .collect();
    actions.sort();
    let mut expected: Vec<String> = [
        "save",
        "undo",
        "redo",
        "find",
        "replace",
        "rename",
        "move_to_trash",
        "empty_trash",
        "new_document",
        "new_folder",
        "focus_mode",
        "hide_binder",
    ]
    .map(String::from)
    .to_vec();
    expected.sort();
    assert_eq!(actions, expected);
    // The item id is the action's name, which the table above relies on.
    for item in menu::items() {
        if let Handler::Ui(a) = item.handler {
            assert_eq!(serde_json::to_value(a).unwrap().as_str().unwrap(), item.id);
        }
    }
}

#[test]
fn every_accelerator_parses_and_none_repeats() {
    let mut seen = Vec::new();
    for item in menu::items() {
        let Some(accel) = item.accelerator else {
            continue;
        };
        accel
            .parse::<muda::accelerator::Accelerator>()
            .unwrap_or_else(|e| panic!("{accel} for {}: {e}", item.id));
        assert!(!seen.contains(&accel), "{accel} is used twice");
        seen.push(accel);
    }
    let ids: Vec<_> = menu::items().map(|i| i.id).collect();
    let mut unique = ids.clone();
    unique.sort();
    unique.dedup();
    assert_eq!(ids.len(), unique.len(), "an item id repeats");
}

// ---- the start screen and enabled items ----------------------------------------------------------

const NEED_A_PROJECT: &[&str] = &[
    "new_document",
    "new_folder",
    "save",
    "undo",
    "redo",
    "find",
    "replace",
    "rename",
    "move_to_trash",
    "empty_trash",
    "focus_mode",
    "hide_binder",
];

#[test]
fn items_that_need_a_project_are_disabled_on_the_start_screen() {
    let r = rig();
    r.shell.launch(None);
    let state = r.fake.last_state();
    assert!(!state.has_project);
    let mut disabled: Vec<&str> = menu::items()
        .filter(|i| !state.enabled(i))
        .map(|i| i.id)
        .collect();
    let mut expected = NEED_A_PROJECT.to_vec();
    disabled.sort();
    expected.sort();
    assert_eq!(disabled, expected);

    // Nothing happens when a disabled item is chosen anyway.
    r.shell.menu_invoke("save");
    r.shell.menu_invoke("empty_trash");
    assert!(r.fake.events().is_empty());
}

#[test]
fn opening_a_project_enables_every_item() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(None);
    r.shell.project_open("main", &book).unwrap();
    let state = r.fake.last_state();
    assert!(state.has_project);
    assert!(menu::items().all(|i| state.enabled(&i)));
}

#[test]
fn the_menu_follows_the_focused_window() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a));
    r.shell.project_open("project-1", &b).unwrap();
    // project-1 is a Project window; a second Project got its own window.
    r.shell.window_focused("project-1");
    r.shell.menu_invoke("find");
    r.shell.window_focused("project-2");
    r.shell.menu_invoke("save");
    assert_eq!(
        r.fake.menu_events(),
        vec![
            (Target::Window("project-1".into()), MenuAction::Find),
            (Target::Window("project-2".into()), MenuAction::Save),
        ]
    );
}

#[test]
fn every_ui_item_sends_its_action_to_the_window() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book));
    r.shell.window_focused("project-1");
    let ui: Vec<_> = menu::items()
        .filter_map(|i| match i.handler {
            Handler::Ui(a) => Some((i.id, a)),
            _ => None,
        })
        .collect();
    for (id, _) in &ui {
        r.shell.menu_invoke(id);
    }
    let sent: Vec<MenuAction> = r.fake.menu_events().into_iter().map(|(_, a)| a).collect();
    assert_eq!(sent, ui.iter().map(|(_, a)| *a).collect::<Vec<_>>());
}

// ---- theme and zoom ------------------------------------------------------------------------------

#[test]
fn theme_and_zoom_write_prefs_tell_every_window_and_survive_a_restart() {
    let r = rig();
    r.shell.launch(None);
    r.shell.menu_invoke("theme_dark");
    r.shell.menu_invoke("zoom_in");
    r.shell.menu_invoke("zoom_in");

    let json = state_json(r.data.path());
    assert_eq!(json["prefs"]["theme"], "dark");
    assert_eq!(json["prefs"]["zoom"], 1.2);
    assert_eq!(r.fake.last_state().theme, ThemeDto::Dark);
    let to_all: Vec<_> = r
        .fake
        .events()
        .into_iter()
        .filter(|(t, e)| *t == Target::All && matches!(e, Event::PrefsChanged { .. }))
        .collect();
    assert_eq!(to_all.len(), 3);
    assert_eq!(
        to_all.last().unwrap().1,
        Event::PrefsChanged {
            theme: Theme::Dark,
            zoom: 1.2
        }
    );

    let (_, restarted) = shell_in(r.data.path(), r.trash.path());
    let prefs = restarted.prefs_get();
    assert_eq!(prefs.theme, ThemeDto::Dark);
    assert_eq!(prefs.zoom, 1.2);

    r.shell.menu_invoke("zoom_reset");
    r.shell.menu_invoke("theme_system");
    assert_eq!(state_json(r.data.path())["prefs"]["zoom"], 1.0);
    assert_eq!(state_json(r.data.path())["prefs"]["theme"], "system");
}

#[test]
fn zoom_steps_stay_clean_and_inside_the_range() {
    let r = rig();
    r.shell.launch(None);
    for _ in 0..30 {
        r.shell.menu_invoke("zoom_out");
    }
    assert_eq!(r.shell.prefs_get().zoom, 0.5);
    for _ in 0..40 {
        r.shell.menu_invoke("zoom_in");
    }
    assert_eq!(r.shell.prefs_get().zoom, 3.0);
    r.shell.menu_invoke("zoom_reset");
    r.shell.menu_invoke("zoom_in");
    r.shell.menu_invoke("zoom_in");
    r.shell.menu_invoke("zoom_in");
    assert_eq!(r.shell.prefs_get().zoom, 1.3);
}

// ---- Empty Trash ---------------------------------------------------------------------------------

fn project_with_trashed_item(r: &Rig) -> usize {
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book));
    let doc = r
        .shell
        .item_create(
            "project-1",
            ParentDto::Section(SectionDto::Manuscript),
            None,
            ItemKindDto::Document,
            Some("Gone".into()),
        )
        .unwrap();
    r.shell.item_trash("project-1", &doc.id).unwrap();
    r.shell.window_focused("project-1");
    r.shell.binder_get("project-1").unwrap().trash.len()
}

#[test]
fn empty_trash_goes_to_the_page_which_asks_in_its_own_dialog() {
    let r = rig();
    assert_eq!(project_with_trashed_item(&r), 1);
    r.shell.menu_invoke("empty_trash");
    // Nothing is emptied until the page confirms and calls `trash_empty`.
    assert_eq!(r.shell.binder_get("project-1").unwrap().trash.len(), 1);
    assert_eq!(
        r.fake.menu_events(),
        vec![(Target::Window("project-1".into()), MenuAction::EmptyTrash)]
    );
}

#[test]
fn trash_empty_empties_without_asking() {
    let r = rig();
    project_with_trashed_item(&r);
    assert_eq!(r.shell.trash_empty("project-1").unwrap(), 1);
    assert!(r.shell.binder_get("project-1").unwrap().trash.is_empty());
}

#[test]
fn trash_remove_takes_one_item_and_sends_the_tree() {
    let r = rig();
    project_with_trashed_item(&r);
    let second = r
        .shell
        .item_create(
            "project-1",
            ParentDto::Section(SectionDto::Manuscript),
            None,
            ItemKindDto::Document,
            Some("Other".into()),
        )
        .unwrap();
    r.shell.item_trash("project-1", &second.id).unwrap();
    let before = r.fake.events().len();
    r.shell.trash_remove("project-1", &second.id).unwrap();
    let tree = r.shell.binder_get("project-1").unwrap();
    assert_eq!(tree.trash.len(), 1);
    assert_ne!(tree.trash[0].id, second.id);
    assert_eq!(r.fake.events().len(), before + 1);
    assert_eq!(
        r.shell.trash_remove("project-1", &second.id),
        Err(CoreError::NotFound)
    );
}

// ---- the in-app menu -----------------------------------------------------------------------------

#[test]
fn the_page_table_has_every_row_of_the_model() {
    use lazuli_desktop_lib::dto::MenuRowDto;
    let table = menu::table();
    assert_eq!(
        table.iter().map(|m| m.label.as_str()).collect::<Vec<_>>(),
        ["File", "Edit", "View", "Help"]
    );
    let mut ids = Vec::new();
    for top in &table {
        for row in &top.rows {
            match row {
                MenuRowDto::Item { item } => ids.push(item.id.clone()),
                MenuRowDto::Theme { items, .. } => ids.extend(items.iter().map(|i| i.id.clone())),
                MenuRowDto::Separator | MenuRowDto::Recent { .. } => {}
            }
        }
    }
    let model: Vec<String> = menu::items().map(|i| i.id.to_string()).collect();
    assert_eq!(ids, model);
}

#[test]
fn the_clipboard_items_are_flagged_so_the_page_leaves_their_keys_to_the_webview() {
    use lazuli_desktop_lib::dto::MenuRowDto;
    let native: Vec<String> = menu::table()
        .iter()
        .flat_map(|m| m.rows.iter())
        .filter_map(|row| match row {
            MenuRowDto::Item { item } if item.native => Some(item.id.clone()),
            _ => None,
        })
        .collect();
    assert_eq!(native, ["cut", "copy", "paste"]);
}

#[test]
fn an_item_runs_in_the_window_that_used_it_not_the_focused_one() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a));
    r.shell.project_open("project-1", &b).unwrap();
    r.shell.window_focused("project-2");
    r.shell.menu_invoke_in("project-1", "save");
    assert_eq!(
        r.fake.menu_events(),
        vec![(Target::Window("project-1".into()), MenuAction::Save)]
    );
}

#[test]
fn an_item_that_needs_a_project_does_nothing_in_the_start_window() {
    let r = rig();
    r.shell.launch(None);
    r.shell.menu_invoke_in("main", "save");
    assert!(r.fake.events().is_empty());
    assert!(!r.shell.menu_state_for("main").has_project);
}

#[test]
fn the_state_follows_the_window_it_is_asked_for() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    r.shell.launch(Some(a));
    assert!(r.shell.menu_state_for("project-1").has_project);
    assert!(!r.shell.menu_state_for("no-such-window").has_project);
}

#[test]
fn every_item_in_the_table_does_something_in_a_project_window() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    *r.fake.home.lock().unwrap() = Some(r.work.path().to_path_buf());
    r.shell.launch(Some(book));
    for item in menu::items() {
        // Quit and Close Window end the app, so `close_window_on_the_last_window_quits_and_quit_keeps_the_open_list` runs them.
        if matches!(item.id, "quit" | "close_window") {
            continue;
        }
        let before = (
            r.fake.events().len(),
            r.fake.shell_events().len(),
            *r.fake.about_windows.lock().unwrap(),
            *r.fake.shortcut_windows.lock().unwrap(),
            r.fake.edits.lock().unwrap().len(),
        );
        r.shell.menu_invoke_in("project-1", item.id);
        let after = (
            r.fake.events().len(),
            r.fake.shell_events().len(),
            *r.fake.about_windows.lock().unwrap(),
            *r.fake.shortcut_windows.lock().unwrap(),
            r.fake.edits.lock().unwrap().len(),
        );
        // The picker is a no-op in the fake, so Open Project has no visible effect here;
        // `open_project_picks_a_folder_and_the_start_window_takes_it` covers it.
        if item.id != "open_project" {
            assert_ne!(before, after, "{} did nothing", item.id);
        }
    }
}

#[test]
fn the_clipboard_items_run_on_the_window_that_had_focus() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book));
    r.shell.menu_invoke_in("project-1", "cut");
    r.shell.menu_invoke_in("project-1", "copy");
    r.shell.menu_invoke_in("project-1", "paste");
    assert_eq!(
        *r.fake.edits.lock().unwrap(),
        vec![
            ("project-1".to_string(), Native::Cut),
            ("project-1".to_string(), Native::Copy),
            ("project-1".to_string(), Native::Paste),
        ]
    );
}

// ---- Open Recent, New Project and Open Project --------------------------------------------------

#[test]
fn open_recent_lists_projects_newest_first_and_opens_one() {
    let r = rig();
    let a = make_project(r.work.path(), "Alpha");
    let b = make_project(r.work.path(), "Beta");
    r.shell.launch(Some(a));
    r.shell.project_open("project-1", &b).unwrap();
    let labels: Vec<String> = r
        .fake
        .last_state()
        .recents
        .iter()
        .map(|x| x.label.clone())
        .collect();
    assert_eq!(labels, vec!["Beta", "Alpha"]);

    // Close Alpha's window, then open it again from the list.
    r.shell.project_close("project-1");
    r.shell.window_focused("project-2");
    r.shell.menu_invoke(&menu::recent_id(1));
    assert_eq!(
        r.fake.creates.lock().unwrap().last().map(String::as_str),
        Some("project-3")
    );
    assert!(r.fake.shell_events().is_empty());
}

#[test]
fn a_missing_recent_project_shows_the_open_failed_result() {
    let r = rig();
    let a = make_project(r.work.path(), "Alpha");
    let b = make_project(r.work.path(), "Beta");
    r.shell.launch(Some(a.clone()));
    r.shell.project_open("project-1", &b).unwrap();
    r.shell.project_close("project-1");
    r.shell.window_focused("project-2");
    std::fs::remove_dir_all(&a).unwrap();
    assert_eq!(r.fake.last_state().recents.len(), 2);

    r.shell.menu_invoke(&menu::recent_id(1));
    let sent = r.fake.shell_events();
    assert_eq!(sent.len(), 1);
    assert_eq!(sent[0].0, Target::Window("project-2".into()));
    let ShellEvent::OpenFailed(OpenFailureDto { path, error }) = &sent[0].1 else {
        panic!("expected OpenFailed, got {:?}", sent[0].1)
    };
    assert_eq!(path, &a.to_string_lossy());
    assert!(matches!(
        error,
        CoreErrorDto::NotAProject | CoreErrorDto::NotFound
    ));
    let json = state_json(r.data.path());
    let listed = |key: &str| {
        json[key]
            .as_array()
            .unwrap()
            .iter()
            .any(|p| Path::new(p.as_str().unwrap()).ends_with("Alpha"))
    };
    assert!(
        !listed("openProjects"),
        "a failed open leaves the open list"
    );
    assert!(listed("recentProjects"), "a failed open stays in recents");
}

#[test]
fn duplicate_folder_names_in_the_recents_show_their_paths() {
    let paths: Vec<String> = ["/a/Book", "/b/Book", "/c/Other"]
        .map(String::from)
        .to_vec();
    let labels: Vec<String> = menu::recent_entries(&paths)
        .into_iter()
        .map(|r| r.label)
        .collect();
    assert_eq!(labels, vec!["/a/Book", "/b/Book", "Other"]);
}

#[test]
fn new_project_asks_the_ui_for_a_name_at_the_home_folder() {
    let r = rig();
    r.shell.launch(None);
    *r.fake.home.lock().unwrap() = Some(r.work.path().to_path_buf());
    // The picker would answer with another folder, so the event shows it was not asked.
    *r.fake.folder.lock().unwrap() = Some(r.work.path().join("picked"));
    r.shell.menu_invoke("new_project");
    assert_eq!(
        r.fake.shell_events(),
        vec![(
            Target::Window("main".into()),
            ShellEvent::NewProjectRequested {
                parent_dir: r.work.path().to_string_lossy().into_owned()
            }
        )]
    );
}

#[test]
fn new_project_picks_a_folder_when_there_is_no_home_folder() {
    let r = rig();
    r.shell.launch(None);
    r.shell.menu_invoke("new_project");
    assert!(r.fake.shell_events().is_empty(), "cancel changes nothing");

    *r.fake.folder.lock().unwrap() = Some(r.work.path().to_path_buf());
    r.shell.menu_invoke("new_project");
    assert_eq!(
        r.fake.shell_events(),
        vec![(
            Target::Window("main".into()),
            ShellEvent::NewProjectRequested {
                parent_dir: r.work.path().to_string_lossy().into_owned()
            }
        )]
    );
}

#[test]
fn open_project_picks_a_folder_and_the_start_window_takes_it() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(None);
    r.shell.menu_invoke("open_project");
    assert!(
        r.fake.last_state().recents.is_empty(),
        "cancel changes nothing"
    );

    *r.fake.folder.lock().unwrap() = Some(book);
    r.shell.menu_invoke("open_project");
    assert_eq!(
        r.fake.shell_events(),
        vec![(Target::Window("main".into()), ShellEvent::ProjectAttached)]
    );
    assert!(r.shell.window_project("main").is_some());
    assert!(r.fake.last_state().has_project);
}

#[test]
fn open_project_on_a_folder_that_is_not_a_project_shows_open_failed() {
    let r = rig();
    r.shell.launch(None);
    let plain = r.work.path().join("plain");
    std::fs::create_dir(&plain).unwrap();
    *r.fake.folder.lock().unwrap() = Some(plain);
    r.shell.menu_invoke("open_project");
    let sent = r.fake.shell_events();
    assert!(matches!(
        sent.as_slice(),
        [(Target::Window(w), ShellEvent::OpenFailed(f))]
            if w == "main" && matches!(f.error, CoreErrorDto::NotAProject)
    ));
}

// ---- Close Window and Quit -----------------------------------------------------------------------

#[test]
fn close_window_on_the_last_window_quits_and_quit_keeps_the_open_list() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book.clone()));
    r.shell.window_focused("project-1");
    r.shell.menu_invoke("quit");
    assert_eq!(*r.fake.exits.lock().unwrap(), 1);
    assert_eq!(
        state_json(r.data.path())["openProjects"]
            .as_array()
            .unwrap()
            .len(),
        1
    );

    let r2 = rig();
    r2.shell.launch(None);
    r2.shell.menu_invoke("close_window");
    assert_eq!(*r2.fake.exits.lock().unwrap(), 1);
}

#[test]
fn about_shortcuts_and_the_native_clipboard_items_send_nothing_to_the_ui() {
    let r = rig();
    r.shell.launch(None);
    for id in ["about", "shortcuts", "cut", "copy", "paste"] {
        r.shell.menu_invoke(id);
    }
    assert!(r.fake.events().is_empty());
    assert!(r.fake.shell_events().is_empty());
}

#[test]
fn keyboard_shortcuts_opens_its_window_from_the_start_screen_too() {
    let r = rig();
    r.shell.launch(None);
    r.shell.menu_invoke("shortcuts");
    r.shell.menu_invoke("shortcuts");
    assert_eq!(*r.fake.shortcut_windows.lock().unwrap(), 2);
    let item = menu::find("shortcuts").unwrap();
    assert!(!item.needs_project);
    assert_eq!(item.label, "Keyboard Shortcuts");
}
