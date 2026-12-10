use lazuli_core::app_state::{AppState, RestorePatch, Theme, MAX_RECENT, STATE_FILE};
use lazuli_core::project::Registry;
use std::fs;
use std::path::{Path, PathBuf};

fn project_in(parent: &Path, name: &str) -> PathBuf {
    Registry::default().create(parent, name).unwrap().close();
    fs::canonicalize(parent.join(name)).unwrap()
}

#[test]
fn a_missing_file_gives_defaults_and_nothing_is_written() {
    let dir = tempfile::tempdir().unwrap();
    let state = AppState::load(dir.path());
    assert!(!state.was_reset());
    assert!(state.open_projects().is_empty());
    assert!(state.recent_projects().is_empty());
    let prefs = state.prefs_get();
    assert_eq!(prefs.theme, Theme::System);
    assert_eq!(prefs.zoom, 1.0);
    assert!(!dir.path().join(STATE_FILE).exists());
}

#[test]
fn prefs_recents_and_restore_state_round_trip() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let stories = project_in(work.path(), "Stories");

    let mut state = AppState::load(data.path());
    state.note_opened(&novel).unwrap();
    state.note_opened(&stories).unwrap();
    let prefs = state.prefs_set(Some(Theme::Dark), Some(1.25)).unwrap();
    assert_eq!(prefs.theme, Theme::Dark);
    state
        .restore_state_set(
            &novel,
            RestorePatch {
                open_item: Some(Some("01JF8Q2N5R2H8M1E4ZK9C7QX3A".into())),
                cursor: Some(1834),
                scroll: Some(1210.0),
                expanded: Some(vec![
                    "manuscript".into(),
                    "01JF8Q2M3XKQ7V4S9T6W0YB1CD".into(),
                ]),
                binder_width: Some(260.0),
            },
        )
        .unwrap();
    state.window_size_set(&novel, 1280, 820).unwrap();

    let loaded = AppState::load(data.path());
    assert!(!loaded.was_reset());
    assert_eq!(loaded.open_projects(), [novel.clone(), stories.clone()]);
    assert_eq!(loaded.recent_projects(), [stories.clone(), novel.clone()]);
    assert_eq!(loaded.prefs_get().theme, Theme::Dark);
    assert_eq!(loaded.prefs_get().zoom, 1.25);
    let restore = loaded.restore_for(&novel).unwrap();
    assert_eq!(
        restore.open_item.as_deref(),
        Some("01JF8Q2N5R2H8M1E4ZK9C7QX3A")
    );
    assert_eq!(restore.cursor, Some(1834));
    assert_eq!(restore.scroll, Some(1210.0));
    assert_eq!(
        restore.expanded,
        ["manuscript", "01JF8Q2M3XKQ7V4S9T6W0YB1CD"]
    );
    assert_eq!(restore.binder_width, Some(260.0));
    let window = restore.window.unwrap();
    assert_eq!((window.width, window.height), (1280, 820));
    assert!(loaded.restore_for(&stories).is_none());
}

#[test]
fn the_file_on_disk_has_the_documented_shape() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let mut state = AppState::load(data.path());
    state.note_opened(&novel).unwrap();
    state
        .restore_state_set(
            &novel,
            RestorePatch {
                open_item: Some(Some("ID".into())),
                cursor: Some(5),
                ..RestorePatch::default()
            },
        )
        .unwrap();
    let json: serde_json::Value =
        serde_json::from_slice(&fs::read(data.path().join(STATE_FILE)).unwrap()).unwrap();
    let key = novel.to_string_lossy().into_owned();
    assert_eq!(json["version"], 1);
    assert_eq!(json["openProjects"], serde_json::json!([key]));
    assert_eq!(json["projects"][&key]["openItem"], "ID");
    assert_eq!(json["projects"][&key]["cursor"], 5);
    assert!(json["projects"][&key].get("scroll").is_none());
}

#[test]
fn a_patch_leaves_other_fields_and_can_clear_the_open_item() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let mut state = AppState::load(data.path());
    let set = |item: Option<Option<String>>, cursor: Option<u64>| RestorePatch {
        open_item: item,
        cursor,
        ..RestorePatch::default()
    };
    state
        .restore_state_set(&novel, set(Some(Some("A".into())), Some(10)))
        .unwrap();
    state
        .restore_state_set(&novel, set(None, Some(20)))
        .unwrap();
    let restore = state.restore_for(&novel).unwrap();
    assert_eq!(
        (restore.open_item.as_deref(), restore.cursor),
        (Some("A"), Some(20))
    );
    state
        .restore_state_set(&novel, set(Some(None), None))
        .unwrap();
    let restore = state.restore_for(&novel).unwrap();
    assert_eq!((restore.open_item, restore.cursor), (None, Some(20)));
}

#[test]
fn patches_parse_from_json_with_null_clearing_the_open_item() {
    let patch: RestorePatch = serde_json::from_str(r#"{"openItem": null, "cursor": 3}"#).unwrap();
    assert_eq!(patch.open_item, Some(None));
    assert_eq!(patch.cursor, Some(3));
    let patch: RestorePatch = serde_json::from_str(r#"{"cursor": 3}"#).unwrap();
    assert_eq!(patch.open_item, None);
    let patch: RestorePatch = serde_json::from_str(r#"{"openItem": "X"}"#).unwrap();
    assert_eq!(patch.open_item, Some(Some("X".into())));
}

#[test]
fn restore_state_is_keyed_by_canonical_path() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let mut state = AppState::load(data.path());
    let patch = RestorePatch {
        cursor: Some(7),
        ..RestorePatch::default()
    };
    #[cfg(unix)]
    {
        let link = work.path().join("link");
        std::os::unix::fs::symlink(&novel, &link).unwrap();
        state.restore_state_set(&link, patch.clone()).unwrap();
        state.note_opened(&link).unwrap();
        assert_eq!(state.restore_for(&novel).unwrap().cursor, Some(7));
        assert_eq!(state.open_projects(), std::slice::from_ref(&novel));
    }
    state
        .restore_state_set(&novel.join("../My Novel"), patch)
        .unwrap();
    assert_eq!(
        AppState::load(data.path())
            .restore_for(&novel)
            .unwrap()
            .cursor,
        Some(7)
    );
}

#[test]
fn a_damaged_file_is_replaced_by_defaults_without_crashing() {
    for damaged in [
        "{ nope",
        "[]",
        "",
        "{\"version\": \"x\"}",
        "{\"version\": 1, \"openProjects\": 4}",
    ] {
        let data = tempfile::tempdir().unwrap();
        fs::write(data.path().join(STATE_FILE), damaged).unwrap();
        let mut state = AppState::load(data.path());
        assert!(state.was_reset(), "{damaged}");
        assert!(state.open_projects().is_empty());
        assert_eq!(state.prefs_get().theme, Theme::System);
        state.prefs_set(Some(Theme::Light), None).unwrap();
        assert!(!state.was_reset());
        let reloaded = AppState::load(data.path());
        assert!(!reloaded.was_reset());
        assert_eq!(reloaded.prefs_get().theme, Theme::Light);
    }
}

#[test]
fn unknown_keys_survive_a_save() {
    let data = tempfile::tempdir().unwrap();
    fs::write(
        data.path().join(STATE_FILE),
        r#"{"version":1,"futureThing":{"a":1},"prefs":{"theme":"dark","zoom":1.5,"font":"Lora"}}"#,
    )
    .unwrap();
    let mut state = AppState::load(data.path());
    assert_eq!(state.prefs_get().theme, Theme::Dark);
    state.prefs_set(None, Some(2.0)).unwrap();
    let json: serde_json::Value =
        serde_json::from_slice(&fs::read(data.path().join(STATE_FILE)).unwrap()).unwrap();
    assert_eq!(json["futureThing"], serde_json::json!({"a": 1}));
    assert_eq!(json["prefs"]["font"], "Lora");
    assert_eq!(json["prefs"]["zoom"], 2.0);
}

#[test]
fn a_project_entry_keeps_unknown_keys() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let key = novel.to_string_lossy().into_owned();
    let seed =
        serde_json::json!({"version":1,"projects":{key.clone():{"cursor":1,"inspectorOpen":true}}});
    fs::write(data.path().join(STATE_FILE), seed.to_string()).unwrap();
    let mut state = AppState::load(data.path());
    state
        .restore_state_set(
            &novel,
            RestorePatch {
                cursor: Some(2),
                ..RestorePatch::default()
            },
        )
        .unwrap();
    let json: serde_json::Value =
        serde_json::from_slice(&fs::read(data.path().join(STATE_FILE)).unwrap()).unwrap();
    assert_eq!(json["projects"][&key]["inspectorOpen"], true);
    assert_eq!(json["projects"][&key]["cursor"], 2);
}

#[test]
fn zoom_is_clamped_and_a_non_number_is_ignored() {
    let data = tempfile::tempdir().unwrap();
    let mut state = AppState::load(data.path());
    assert_eq!(state.prefs_set(None, Some(99.0)).unwrap().zoom, 3.0);
    assert_eq!(state.prefs_set(None, Some(0.01)).unwrap().zoom, 0.5);
    assert_eq!(state.prefs_set(None, Some(f64::NAN)).unwrap().zoom, 0.5);
}

#[test]
fn recents_are_newest_first_deduplicated_and_capped() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let mut state = AppState::load(data.path());
    let all: Vec<PathBuf> = (0..MAX_RECENT + 3)
        .map(|n| project_in(work.path(), &format!("P{n}")))
        .collect();
    for path in &all {
        state.note_opened(path).unwrap();
    }
    state.note_opened(&all[5]).unwrap();
    let recents = state.recent_projects();
    assert_eq!(recents.len(), MAX_RECENT);
    assert_eq!(recents[0], all[5]);
    assert_eq!(recents.iter().filter(|p| **p == all[5]).count(), 1);
    assert_eq!(state.open_projects().len(), MAX_RECENT + 3);
}

#[test]
fn closing_removes_from_the_open_list_and_forgetting_also_from_recents() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let a = project_in(work.path(), "A");
    let b = project_in(work.path(), "B");
    let mut state = AppState::load(data.path());
    state.note_opened(&a).unwrap();
    state.note_opened(&b).unwrap();
    state.note_closed(&a).unwrap();
    assert_eq!(state.open_projects(), std::slice::from_ref(&b));
    assert_eq!(state.recent_projects(), [b.clone(), a.clone()]);
    state.forget(&b).unwrap();
    assert!(state.open_projects().is_empty());
    assert_eq!(state.recent_projects(), [a]);
}

#[test]
fn a_moved_project_loses_its_restore_state_on_load() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let mut state = AppState::load(data.path());
    state
        .restore_state_set(
            &novel,
            RestorePatch {
                cursor: Some(9),
                ..RestorePatch::default()
            },
        )
        .unwrap();
    let moved = work.path().join("Renamed");
    fs::rename(&novel, &moved).unwrap();
    let reloaded = AppState::load(data.path());
    assert!(reloaded.restore_for(&novel).is_none());
    assert!(reloaded.restore_for(&moved).is_none());
}

#[test]
fn state_is_created_in_a_missing_app_data_folder() {
    let root = tempfile::tempdir().unwrap();
    let dir = root.path().join("deep/app-data");
    let mut state = AppState::load(&dir);
    state.prefs_set(Some(Theme::Dark), None).unwrap();
    assert!(dir.join(STATE_FILE).is_file());
}

#[test]
fn an_unreadable_state_file_is_never_overwritten() {
    let data = tempfile::tempdir().unwrap();
    // A folder named state.json can't be read as a file, on every OS and for every user.
    fs::create_dir(data.path().join(STATE_FILE)).unwrap();
    let mut state = AppState::load(data.path());
    assert!(!state.was_reset());
    assert_eq!(state.prefs_get().theme, Theme::System);
    assert!(matches!(
        state.prefs_set(Some(Theme::Dark), None),
        Err(lazuli_core::CoreError::Io { .. })
    ));
    assert!(data.path().join(STATE_FILE).is_dir());
}

#[test]
fn window_position_round_trips_and_a_resize_keeps_it() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let mut state = AppState::load(data.path());
    state.window_size_set(&novel, 1000, 700).unwrap();
    state.window_position_set(&novel, -1280, 40).unwrap();
    state.window_size_set(&novel, 1200, 800).unwrap();

    let loaded = AppState::load(data.path());
    let restore = loaded.restore_for(&novel).unwrap();
    let size = restore.window.unwrap();
    assert_eq!((size.width, size.height), (1200, 800));
    let at = restore.position.unwrap();
    assert_eq!((at.x, at.y), (-1280, 40));
}

#[test]
fn a_state_file_without_a_position_loads() {
    let data = tempfile::tempdir().unwrap();
    let work = tempfile::tempdir().unwrap();
    let novel = project_in(work.path(), "My Novel");
    let mut state = AppState::load(data.path());
    state.window_size_set(&novel, 900, 600).unwrap();
    let restore = AppState::load(data.path()).restore_for(&novel).unwrap();
    assert!(restore.position.is_none());
}
