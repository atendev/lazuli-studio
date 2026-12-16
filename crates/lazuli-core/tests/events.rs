use lazuli_core::app_state::Theme;
use lazuli_core::events::{Event, EventSink, MenuAction, RecordingSink};
use serde_json::json;

#[test]
fn recording_sink_keeps_events_in_order() {
    let sink = RecordingSink::default();
    sink.emit(Event::DocumentMissing { id: "A".into() });
    sink.emit(Event::FlushRequest { token: 7 });
    assert_eq!(
        sink.events(),
        vec![
            Event::DocumentMissing { id: "A".into() },
            Event::FlushRequest { token: 7 },
        ]
    );
}

#[test]
fn take_drains_the_record() {
    let sink = RecordingSink::default();
    sink.emit(Event::Menu {
        action: MenuAction::Save,
    });
    assert_eq!(sink.take().len(), 1);
    assert!(sink.events().is_empty());
}

#[test]
fn sink_works_as_a_shared_trait_object() {
    let sink = std::sync::Arc::new(RecordingSink::default());
    let dynamic: std::sync::Arc<dyn EventSink> = sink.clone();
    let handle = std::thread::spawn(move || dynamic.emit(Event::FlushRequest { token: 1 }));
    handle.join().unwrap();
    assert_eq!(sink.events().len(), 1);
}

#[test]
fn the_events_serialise_with_their_names() {
    let all = vec![
        (
            Event::BinderChanged {
                tree: lazuli_core::binder::Binder::default(),
            },
            "binder_changed",
        ),
        (
            Event::DocumentChanged {
                id: "A".into(),
                text: "t".into(),
                hash: "h".into(),
            },
            "document_changed",
        ),
        (
            Event::DocumentMissing { id: "A".into() },
            "document_missing",
        ),
        (
            Event::PrefsChanged {
                theme: Theme::Dark,
                zoom: 1.25,
            },
            "prefs_changed",
        ),
        (
            Event::Menu {
                action: MenuAction::MoveToTrash,
            },
            "menu",
        ),
        (Event::FlushRequest { token: 3 }, "flush_request"),
        (
            Event::ProjectChanged {
                labels: Vec::new(),
                statuses: Vec::new(),
            },
            "project_changed",
        ),
        (
            Event::ProjectFileInvalid {
                error: lazuli_core::CoreError::Damaged,
            },
            "project_file_invalid",
        ),
    ];
    for (event, name) in all {
        let value = serde_json::to_value(&event).unwrap();
        assert_eq!(value["event"], name);
    }
}

#[test]
fn menu_actions_serialise_in_snake_case() {
    let all = [
        (MenuAction::Save, "save"),
        (MenuAction::Undo, "undo"),
        (MenuAction::Redo, "redo"),
        (MenuAction::Find, "find"),
        (MenuAction::Replace, "replace"),
        (MenuAction::Rename, "rename"),
        (MenuAction::MoveToTrash, "move_to_trash"),
        (MenuAction::EmptyTrash, "empty_trash"),
        (MenuAction::NewDocument, "new_document"),
        (MenuAction::NewFolder, "new_folder"),
        (MenuAction::FocusMode, "focus_mode"),
        (MenuAction::HideBinder, "hide_binder"),
    ];
    for (action, name) in all {
        assert_eq!(serde_json::to_value(action).unwrap(), json!(name));
    }
}
