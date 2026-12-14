//! The shell's commands driven with a recording host and outbox, so no window is needed.

use lazuli_core::binder::DirTrash;
use lazuli_core::project::Registry;
use lazuli_core::{CoreError, Event};
use lazuli_desktop_lib::dto::{
    CoreErrorDto, ItemKindDto, OpenResultDto, ParentDto, RestorePatchDto, SectionDto, ThemeDto,
};
use lazuli_desktop_lib::menu::MenuState;
use lazuli_desktop_lib::shell::{FlushBoard, Outbox, Shell, ShellEvent, Target, WindowHost};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use tempfile::TempDir;

#[derive(Debug, Clone, PartialEq)]
enum Call {
    Create(String, String),
    Update(String, String),
    Focus(String),
    Close(String),
    Exit,
    Position(String, (i32, i32)),
    Assets(PathBuf),
}

#[derive(Default)]
struct Fake {
    calls: Mutex<Vec<Call>>,
    events: Mutex<Vec<(Target, Event)>>,
    shell_events: Mutex<Vec<(Target, ShellEvent)>>,
    /// Where this stand-in for the UI answers `flush_request`; it always saves fine.
    board: OnceLock<Arc<FlushBoard>>,
}

impl Fake {
    fn calls(&self) -> Vec<Call> {
        self.calls.lock().unwrap().clone()
    }
    fn creates(&self) -> Vec<String> {
        self.calls()
            .into_iter()
            .filter_map(|c| match c {
                Call::Create(label, _) => Some(label),
                _ => None,
            })
            .collect()
    }
    fn events(&self) -> Vec<(Target, Event)> {
        self.events.lock().unwrap().clone()
    }
    fn shell_events(&self) -> Vec<(Target, ShellEvent)> {
        self.shell_events.lock().unwrap().clone()
    }
}

impl WindowHost for Fake {
    fn create_window(&self, label: &str, title: &str, _: Option<(u32, u32)>) {
        self.calls
            .lock()
            .unwrap()
            .push(Call::Create(label.into(), title.into()));
    }
    fn update_window(&self, label: &str, title: &str, _: Option<(u32, u32)>) {
        self.calls
            .lock()
            .unwrap()
            .push(Call::Update(label.into(), title.into()));
    }
    fn focus(&self, label: &str) {
        self.calls.lock().unwrap().push(Call::Focus(label.into()));
    }
    fn close(&self, label: &str) {
        self.calls.lock().unwrap().push(Call::Close(label.into()));
    }
    fn exit(&self) {
        self.calls.lock().unwrap().push(Call::Exit);
    }
    fn pick_folder(&self, _: &str) -> Option<PathBuf> {
        None
    }
    fn home_dir(&self) -> Option<PathBuf> {
        None
    }
    fn confirm(&self, _: &str, _: &str, _: &str) -> bool {
        false
    }
    fn refresh_menu(&self, _: &MenuState) {}
    fn allow_project_assets(&self, root: &Path) {
        self.calls.lock().unwrap().push(Call::Assets(root.into()));
    }
    fn restore_position(&self, label: &str, position: (i32, i32), _size: (u32, u32)) {
        self.calls
            .lock()
            .unwrap()
            .push(Call::Position(label.into(), position));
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

struct Rig {
    data: TempDir,
    work: TempDir,
    trash: TempDir,
    fake: Arc<Fake>,
    shell: Shell,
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

fn shell_in(data: &Path, trash: &Path) -> (Arc<Fake>, Shell) {
    shell_with_positions(data, trash, true)
}

/// A shell whose windows report real positions (`true`, X11 and the other desktops) or not (`false`, Wayland).
fn shell_with_positions(data: &Path, trash: &Path, positions: bool) -> (Arc<Fake>, Shell) {
    let fake = Arc::new(Fake::default());
    let shell = Shell::new(
        data,
        fake.clone(),
        fake.clone(),
        Arc::new(DirTrash::new(trash)),
    )
    .with_window_positions(positions);
    let _ = fake.board.set(shell.flush_board());
    (fake, shell)
}

/// Makes a Project folder with the core, then lets it go so the shell can open it.
fn make_project(parent: &Path, name: &str) -> PathBuf {
    let project = Registry::default().create(parent, name).unwrap();
    let root = project.root().to_path_buf();
    project.close();
    root
}

fn state_json(data: &Path) -> serde_json::Value {
    serde_json::from_slice(&std::fs::read(data.join("state.json")).unwrap()).unwrap()
}

fn open_list(data: &Path) -> Vec<String> {
    state_json(data)["openProjects"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_str().unwrap().to_string())
        .collect()
}

#[test]
fn opening_a_project_twice_brings_the_first_window_forward() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(None);
    assert_eq!(r.fake.creates(), vec!["main"]);

    let first = r.shell.project_open("main", &book).unwrap();
    assert!(matches!(first, OpenResultDto::Opened { .. }));
    let again = r.shell.project_open("main", &book).unwrap();
    assert_eq!(again, OpenResultDto::AlreadyOpen);

    // The start window was reused and no second window was made.
    assert_eq!(r.fake.creates(), vec!["main"]);
    assert_eq!(
        r.fake.calls().last(),
        Some(&Call::Focus("main".to_string()))
    );
}

#[test]
fn every_opened_project_is_added_to_the_asset_scope_once() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    let other = make_project(r.work.path(), "Other");
    r.shell.launch(None);
    r.shell.project_open("main", &book).unwrap();
    r.shell.project_open("main", &book).unwrap();
    r.shell.project_open("project-1", &other).unwrap();
    let assets: Vec<String> = r
        .fake
        .calls()
        .into_iter()
        .filter_map(|c| match c {
            Call::Assets(p) => p.file_name().map(|n| n.to_string_lossy().into_owned()),
            _ => None,
        })
        .collect();
    assert_eq!(assets, vec!["Book", "Other"]);
}

#[test]
fn the_start_window_is_reused_and_titled_with_the_project_name() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(None);
    let result = r.shell.project_open("main", &book).unwrap();
    let OpenResultDto::Opened { view } = result else {
        panic!("expected Opened")
    };
    assert_eq!(view.name, "Book");
    assert!(r
        .fake
        .calls()
        .contains(&Call::Update("main".into(), "Book".into())));
    assert_eq!(r.shell.window_project("main"), Some(*view));
}

#[test]
fn a_second_project_from_a_project_window_gets_a_window_of_its_own() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(None);
    r.shell.project_open("main", &a).unwrap();
    let result = r.shell.project_open("main", &b).unwrap();
    assert_eq!(result, OpenResultDto::OpenedInNewWindow);
    assert!(r
        .fake
        .calls()
        .contains(&Call::Create("project-1".into(), "B".into())));
    assert_eq!(r.shell.window_project("project-1").unwrap().name, "B");
    assert_eq!(r.shell.window_project("main").unwrap().name, "A");
}

#[test]
fn project_create_makes_a_project_and_opens_it() {
    let r = rig();
    r.shell.launch(None);
    let result = r
        .shell
        .project_create("main", r.work.path(), "Novel")
        .unwrap();
    let OpenResultDto::Opened { view } = result else {
        panic!("expected Opened")
    };
    assert_eq!(view.name, "Novel");
    assert!(r.work.path().join("Novel/.lazuli/project.json").is_file());
    assert_eq!(
        r.shell.project_create("main", r.work.path(), "Novel"),
        Err(CoreError::NameTaken)
    );
}

#[test]
fn launch_reopens_two_of_three_and_reports_the_one_that_is_gone() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    let gone = make_project(r.work.path(), "Gone");
    {
        let (_, first_run) = shell_in(r.data.path(), r.trash.path());
        first_run.launch(None);
        for p in [&a, &gone, &b] {
            first_run.project_open("main", p).unwrap();
        }
        first_run.quit();
    }
    std::fs::remove_dir_all(&gone).unwrap();

    let (fake, shell) = shell_in(r.data.path(), r.trash.path());
    shell.launch(None);
    assert_eq!(fake.creates().len(), 2);
    let failures = shell.launch_report();
    assert_eq!(failures.len(), 1);
    assert!(failures[0].path.ends_with("Gone"));
    assert_ne!(failures[0].error, CoreErrorDto::Damaged);
    assert!(shell.launch_report().is_empty(), "reading clears the list");
    // The failed path is dropped from the open list so it is not retried.
    assert_eq!(open_list(r.data.path()).len(), 2);
}

#[test]
fn launch_shows_the_start_screen_when_every_reopen_fails() {
    let r = rig();
    let gone = make_project(r.work.path(), "Gone");
    {
        let (_, first_run) = shell_in(r.data.path(), r.trash.path());
        first_run.launch(None);
        first_run.project_open("main", &gone).unwrap();
        first_run.quit();
    }
    std::fs::remove_dir_all(&gone).unwrap();
    let (fake, shell) = shell_in(r.data.path(), r.trash.path());
    shell.launch(None);
    assert_eq!(fake.creates(), vec!["main"]);
    assert_eq!(shell.launch_report().len(), 1);
}

#[test]
fn launch_with_nothing_to_reopen_shows_the_start_screen() {
    let r = rig();
    r.shell.launch(None);
    assert_eq!(r.fake.creates(), vec!["main"]);
    assert!(r.shell.window_project("main").is_none());
}

#[test]
fn launch_opens_a_path_given_on_the_command_line() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book));
    assert_eq!(r.fake.creates(), vec!["project-1"]);
    assert_eq!(r.shell.window_project("project-1").unwrap().name, "Book");
}

#[test]
fn a_second_launch_with_the_same_path_opens_no_new_window() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book.clone()));
    r.shell.second_launch(Some(book));
    assert_eq!(r.fake.creates(), vec!["project-1"]);
    assert_eq!(
        r.fake.calls().last(),
        Some(&Call::Focus("project-1".to_string()))
    );
}

#[test]
fn a_second_launch_with_a_new_path_opens_it_and_without_a_path_focuses() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a));
    r.shell.second_launch(Some(b));
    assert_eq!(r.fake.creates(), vec!["project-1", "project-2"]);
    r.shell.second_launch(None);
    assert_eq!(
        r.fake.calls().last(),
        Some(&Call::Focus("project-1".to_string()))
    );
}

#[test]
fn a_second_launch_that_cannot_open_tells_the_start_window_once() {
    let r = rig();
    r.shell.launch(None);
    let bad = r.work.path().join("not-a-project");
    r.shell.second_launch(Some(bad.clone()));
    let shown: Vec<_> = r
        .fake
        .shell_events()
        .into_iter()
        .filter_map(|(target, event)| match event {
            ShellEvent::OpenFailed(failure) => Some((target, failure)),
            _ => None,
        })
        .collect();
    assert_eq!(shown.len(), 1);
    assert_eq!(shown[0].0, Target::Window("main".to_string()));
    assert_eq!(shown[0].1.path, bad.to_string_lossy());
    assert_eq!(
        r.fake.calls().last(),
        Some(&Call::Focus("main".to_string()))
    );
    assert!(
        r.shell.launch_report().is_empty(),
        "a failure the window was told about is not left for a reload"
    );
}

#[test]
fn a_second_launch_that_cannot_open_opens_a_start_window_when_none_is_open() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    r.shell.launch(Some(a));
    r.shell
        .second_launch(Some(r.work.path().join("not-a-project")));
    assert_eq!(r.fake.creates(), vec!["project-1", "main"]);
    assert_eq!(
        r.shell.launch_report().len(),
        1,
        "the new window reads it on load"
    );
    assert!(r.shell.launch_report().is_empty());
}

#[test]
fn closing_the_last_window_quits_and_keeps_it_for_the_next_launch() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a));
    r.shell.second_launch(Some(b));
    r.shell.window_closed("project-1");
    assert!(!r.fake.calls().contains(&Call::Exit));
    assert_eq!(
        open_list(r.data.path()).len(),
        1,
        "a closed window is forgotten"
    );
    r.shell.window_closed("project-2");
    assert_eq!(r.fake.calls().last(), Some(&Call::Exit));
    assert_eq!(open_list(r.data.path()).len(), 1, "the last one reopens");
}

#[test]
fn quit_keeps_every_open_project_for_the_next_launch() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a));
    r.shell.second_launch(Some(b));
    r.shell.quit();
    r.shell.window_closed("project-1");
    r.shell.window_closed("project-2");
    assert_eq!(open_list(r.data.path()).len(), 2);
}

#[test]
fn an_exit_request_keeps_every_open_project_for_the_next_launch() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a));
    r.shell.second_launch(Some(b));
    r.shell.exit_requested();
    r.shell.window_closed("project-1");
    r.shell.window_closed("project-2");
    assert_eq!(open_list(r.data.path()).len(), 2);
}

#[test]
fn project_close_frees_the_project_so_it_can_open_again() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a.clone()));
    r.shell.second_launch(Some(b));
    r.shell.project_close("project-1");
    assert!(r.fake.calls().contains(&Call::Close("project-1".into())));
    assert!(matches!(
        r.shell.project_open("project-2", &a),
        Ok(OpenResultDto::OpenedInNewWindow)
    ));
}

#[test]
fn window_size_and_restore_state_are_saved() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book.clone()));
    r.shell.window_resized("project-1", 900, 700);
    r.shell
        .restore_state_set(
            "project-1",
            RestorePatchDto {
                open_item: Some(Some("abc".into())),
                cursor: Some(12),
                expanded: Some(vec!["manuscript".into()]),
                ..Default::default()
            },
        )
        .unwrap();
    r.shell.window_closed("project-1");

    let (fake, shell) = shell_in(r.data.path(), r.trash.path());
    shell.launch(Some(book));
    let view = shell.window_project("project-1").unwrap();
    let restore = view.restore.unwrap();
    assert_eq!(restore.open_item.as_deref(), Some("abc"));
    assert_eq!(restore.cursor, Some(12));
    assert_eq!(
        restore.window.map(|w| (w.width, w.height)),
        Some((900, 700))
    );
    assert_eq!(fake.creates(), vec!["project-1"]);
}

#[test]
fn window_position_is_saved_and_handed_to_the_host_on_reopen() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book.clone()));
    // A window nobody moved has nothing to restore.
    assert!(!r
        .fake
        .calls()
        .iter()
        .any(|c| matches!(c, Call::Position(..))));
    r.shell.window_moved("project-1", -1200, 64);
    r.shell.window_moved("project-1", -1100, 70);
    r.shell.window_moved("project-1", -32000, -32000);
    r.shell.window_resized("project-1", 900, 700);
    r.shell.window_closed("project-1");

    let (fake, shell) = shell_in(r.data.path(), r.trash.path());
    shell.launch(Some(book));
    assert!(fake
        .calls()
        .contains(&Call::Position("project-1".into(), (-1100, 70))));
}

#[test]
fn a_wayland_move_leaves_the_saved_position_alone() {
    let data = TempDir::new().unwrap();
    let work = TempDir::new().unwrap();
    let trash = TempDir::new().unwrap();
    let book = make_project(work.path(), "Book");

    // An X11 run saves a real position.
    let (_, x11) = shell_with_positions(data.path(), trash.path(), true);
    x11.launch(Some(book.clone()));
    x11.window_moved("project-1", -1200, 64);
    x11.window_closed("project-1");

    // A Wayland run is told the window moved to (0, 0) and must not save that.
    let (_, wayland) = shell_with_positions(data.path(), trash.path(), false);
    wayland.launch(Some(book.clone()));
    wayland.window_moved("project-1", 0, 0);
    wayland.window_resized("project-1", 900, 700);
    wayland.window_closed("project-1");

    let (fake, again) = shell_with_positions(data.path(), trash.path(), true);
    again.launch(Some(book));
    assert!(fake
        .calls()
        .contains(&Call::Position("project-1".into(), (-1200, 64))));
}

#[test]
fn a_wayland_run_saves_no_position_when_none_was_saved() {
    let data = TempDir::new().unwrap();
    let work = TempDir::new().unwrap();
    let trash = TempDir::new().unwrap();
    let book = make_project(work.path(), "Book");

    let (_, wayland) = shell_with_positions(data.path(), trash.path(), false);
    wayland.launch(Some(book.clone()));
    wayland.window_moved("project-1", 0, 0);
    wayland.window_closed("project-1");

    let (fake, again) = shell_with_positions(data.path(), trash.path(), true);
    again.launch(Some(book));
    assert!(!fake.calls().iter().any(|c| matches!(c, Call::Position(..))));
}

#[test]
fn restore_state_for_a_window_with_no_project_is_not_found() {
    let r = rig();
    r.shell.launch(None);
    assert_eq!(
        r.shell
            .restore_state_set("main", RestorePatchDto::default()),
        Err(CoreError::NotFound)
    );
}

#[test]
fn binder_commands_send_binder_changed_to_the_window() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book));
    let w = "project-1";

    let doc = r
        .shell
        .item_create(
            w,
            ParentDto::Section(SectionDto::Manuscript),
            None,
            ItemKindDto::Document,
            Some("Ch 1".into()),
        )
        .unwrap();
    r.shell.item_rename(w, &doc.id, "Chapter 1").unwrap();
    let folder = r
        .shell
        .item_create(
            w,
            ParentDto::Section(SectionDto::Manuscript),
            None,
            ItemKindDto::Folder,
            None,
        )
        .unwrap();
    r.shell
        .item_move(w, &doc.id, ParentDto::Item(folder.id.clone()), None)
        .unwrap();
    r.shell.item_trash(w, &doc.id).unwrap();
    r.shell.item_put_back(w, &doc.id).unwrap();
    r.shell.item_trash(w, &doc.id).unwrap();
    assert_eq!(r.shell.trash_empty(w).unwrap(), 1);

    let events = r.fake.events();
    assert_eq!(events.len(), 8);
    assert!(events
        .iter()
        .all(|(t, e)| *t == Target::Window(w.into()) && matches!(e, Event::BinderChanged { .. })));
    let Event::BinderChanged { tree } = &events.last().unwrap().1 else {
        unreachable!()
    };
    assert!(tree.trash.is_empty());
    assert_eq!(r.shell.binder_get(w).unwrap().manuscript.len(), 1);
    assert_eq!(r.fake.events().len(), 8, "binder_get sends nothing");
}

#[test]
fn a_binder_error_is_returned_as_a_core_error() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book));
    assert_eq!(
        r.shell.item_rename("project-1", "nope", "X"),
        Err(CoreError::NotFound)
    );
    assert_eq!(
        r.shell.item_trash("main", "x"),
        Err(CoreError::NotFound),
        "a window with no Project has no binder"
    );
}

#[test]
fn prefs_set_sends_prefs_changed_to_every_window_and_is_remembered() {
    let r = rig();
    r.shell.launch(None);
    let prefs = r.shell.prefs_set(Some(ThemeDto::Dark), Some(1.25)).unwrap();
    assert_eq!(prefs.theme, ThemeDto::Dark);
    assert_eq!(r.shell.prefs_get(), prefs);
    assert_eq!(
        r.fake.events(),
        vec![(
            Target::All,
            Event::PrefsChanged {
                theme: "dark".into(),
                zoom: 1.25
            }
        )]
    );
    let (_, again) = shell_in(r.data.path(), r.trash.path());
    assert_eq!(again.prefs_get().theme, ThemeDto::Dark);
}

#[test]
fn recent_projects_lists_what_was_opened_newest_first() {
    let r = rig();
    let a = make_project(r.work.path(), "A");
    let b = make_project(r.work.path(), "B");
    r.shell.launch(Some(a));
    r.shell.second_launch(Some(b));
    let recent = r.shell.recent_projects();
    assert!(recent[0].ends_with("B") && recent[1].ends_with("A"));
}

#[test]
fn the_view_tree_matches_the_core_tree() {
    let r = rig();
    let book = make_project(r.work.path(), "Book");
    r.shell.launch(Some(book));
    r.shell
        .item_create(
            "project-1",
            ParentDto::Section(SectionDto::Research),
            None,
            ItemKindDto::Folder,
            Some("Notes".into()),
        )
        .unwrap();
    let tree = r.shell.binder_get("project-1").unwrap();
    assert_eq!(tree.research.len(), 1);
    assert_eq!(tree.research[0].name, "Notes");
    assert!(tree.research[0].children.is_some());
    assert!(tree.manuscript.is_empty());
}
