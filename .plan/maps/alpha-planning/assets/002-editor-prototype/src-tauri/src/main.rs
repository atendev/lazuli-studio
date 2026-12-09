use std::{fs, path::PathBuf};

fn out_dir() -> PathBuf {
    let d = std::env::var("LAZULI_OUT").map(PathBuf::from).unwrap_or_else(|_| PathBuf::from("out"));
    let _ = fs::create_dir_all(&d);
    d
}

#[tauri::command]
fn bench_mode() -> bool {
    std::env::var("LAZULI_BENCH").is_ok()
}

#[tauri::command]
fn shots_mode() -> bool {
    std::env::var("LAZULI_SHOTS").is_ok()
}

#[tauri::command]
fn write_out(name: String, text: String) -> Result<(), String> {
    if name.contains('/') || name.contains("..") {
        return Err("bad name".into());
    }
    fs::write(out_dir().join(name), text).map_err(|e| e.to_string())
}

#[tauri::command]
fn snapshot(window: tauri::WebviewWindow, name: String) -> Result<(), String> {
    if name.contains('/') || name.contains("..") {
        return Err("bad name".into());
    }
    let path = out_dir().join(format!("{name}.png"));
    window
        .with_webview(move |wv| {
            #[cfg(target_os = "linux")]
            {
                use webkit2gtk::{SnapshotOptions, SnapshotRegion, WebViewExt};
                wv.inner().snapshot(SnapshotRegion::Visible, SnapshotOptions::NONE, None::<&gtk::gio::Cancellable>, move |res| {
                    if let Ok(surface) = res {
                        if let Ok(img) = gtk::cairo::ImageSurface::try_from(surface) {
                            if let Ok(mut f) = std::fs::File::create(&path) {
                                let _ = img.write_to_png(&mut f);
                            }
                        }
                    }
                });
            }
            #[cfg(not(target_os = "linux"))]
            {
                let _ = (wv, &path);
            }
        })
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn finish(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn webview_info(window: tauri::WebviewWindow) -> Result<serde_json::Value, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    window
        .with_webview(move |wv| {
            #[cfg(target_os = "linux")]
            {
                use webkit2gtk::{WebContextExt, WebViewExt};
                let v = wv.inner();
                let info = match v.context() {
                    Some(c) => serde_json::json!({
                        "spellCheckingEnabled": c.is_spell_checking_enabled(),
                        "spellCheckingLanguages": c.spell_checking_languages().iter().map(|s| s.to_string()).collect::<Vec<_>>(),
                    }),
                    None => serde_json::json!({"context": null}),
                };
                let _ = tx.send(info);
            }
            #[cfg(not(target_os = "linux"))]
            {
                let _ = (wv, &tx);
            }
        })
        .map_err(|e| e.to_string())?;
    rx.recv_timeout(std::time::Duration::from_secs(5)).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(target_os = "linux")]
            {
                use tauri::Manager;
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.with_webview(|wv| {
                        use webkit2gtk::{InputMethodContextExt, WebContextExt, WebViewExt};
                        let v = wv.inner();
                        if std::env::var("LAZULI_PREEDIT").is_ok() {
                            if let Some(ic) = v.input_method_context() {
                                ic.set_enable_preedit(true);
                            }
                        }
                        if std::env::var("LAZULI_NOSPELL").is_err() {
                            if let Some(c) = v.context() {
                                c.set_spell_checking_enabled(true);
                                c.set_spell_checking_languages(&["en_US"]);
                            }
                        }
                    });
                }
            }
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![bench_mode, write_out, finish, webview_info, snapshot, shots_mode])
        .run(tauri::generate_context!())
        .expect("tauri run failed");
}
