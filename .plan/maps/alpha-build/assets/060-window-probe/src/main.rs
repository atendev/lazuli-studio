use tauri::{WebviewUrl, WebviewWindowBuilder, WindowEvent};
#[tauri::command]
fn log(msg: String) { eprintln!("PAGE {msg}"); }
fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![log])
        .setup(|app| {
            let transparent = std::env::var("PROBE_TRANSPARENT").is_ok();
            let w = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("chrome-probe").decorations(std::env::var("PROBE_DECORATED").is_ok())
                .transparent(transparent)
                .inner_size(800.0, 500.0).min_inner_size(400.0, 300.0).build()?;
            let w2 = w.clone();
            w.on_window_event(move |e| match e {
                WindowEvent::Resized(s) => eprintln!("RESIZED {}x{} max={:?} full={:?}", s.width, s.height, w2.is_maximized(), w2.is_fullscreen()),
                WindowEvent::Moved(p) => eprintln!("MOVED {},{}", p.x, p.y),
                WindowEvent::CloseRequested { .. } => eprintln!("CLOSE_REQUESTED"),
                WindowEvent::Focused(f) => eprintln!("FOCUSED {f}"),
                _ => {}
            });
            Ok(())
        })
        .run(tauri::generate_context!()).unwrap();
}
