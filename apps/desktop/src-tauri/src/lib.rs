//! Lazuli desktop shell. Thin command wrappers over `lazuli-core`.

use tauri_specta::{collect_commands, Builder};

/// The app version, read from the core so the shell and the core never disagree.
#[tauri::command]
fn app_version() -> String {
    lazuli_core::VERSION.to_string()
}

fn specta_builder() -> Builder<tauri::Wry> {
    Builder::<tauri::Wry>::new().commands(collect_commands![app_version])
}

/// Starts the app.
pub fn run() {
    let builder = specta_builder();

    #[cfg(debug_assertions)]
    builder
        .export(
            specta_typescript::Typescript::default(),
            "../src/bindings.ts",
        )
        .expect("failed to export the typed IPC bindings");

    tauri::Builder::default()
        .invoke_handler(builder.invoke_handler())
        .setup(move |app| {
            builder.mount_events(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Lazuli");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn app_version_matches_the_core() {
        assert_eq!(app_version(), lazuli_core::VERSION);
    }

    #[test]
    fn the_bindings_builder_collects_the_command() {
        assert!(specta_builder()
            .export(
                specta_typescript::Typescript::default(),
                concat!(env!("CARGO_MANIFEST_DIR"), "/../src/bindings.ts")
            )
            .is_ok());
    }
}
