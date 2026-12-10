//! The Tauri side of the shell: real windows and real events.

use crate::dto::{BinderDto, ThemeDto};
use crate::shell::{Outbox, Target, WindowHost};
use lazuli_core::Event;
use serde::{Deserialize, Serialize};
use specta::Type;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_specta::Event as _;

/// After any reconcile or binder action; the whole tree. Sent to the window that holds the Project.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct BinderChanged {
    pub tree: BinderDto,
}

/// To every window, after any window changes the prefs.
#[derive(Debug, Clone, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct PrefsChanged {
    pub theme: ThemeDto,
    pub zoom: f64,
}

/// The real windowing system and event bus.
pub struct TauriHost {
    pub app: AppHandle,
}

impl WindowHost for TauriHost {
    fn create_window(&self, label: &str, title: &str, size: Option<(u32, u32)>) {
        let (w, h) = size.unwrap_or((1100, 800));
        let built =
            WebviewWindowBuilder::new(&self.app, label, WebviewUrl::App("index.html".into()))
                .title(title)
                .inner_size(f64::from(w), f64::from(h))
                .build();
        if let Err(err) = built {
            eprintln!("could not open window {label}: {err}");
        }
    }

    fn update_window(&self, label: &str, title: &str, size: Option<(u32, u32)>) {
        if let Some(window) = self.app.get_webview_window(label) {
            let _ = window.set_title(title);
            if let Some((w, h)) = size {
                let _ = window.set_size(tauri::LogicalSize::new(f64::from(w), f64::from(h)));
            }
            let _ = window.set_focus();
        }
    }

    fn focus(&self, label: &str) {
        if let Some(window) = self.app.get_webview_window(label) {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }

    fn close(&self, label: &str) {
        if let Some(window) = self.app.get_webview_window(label) {
            let _ = window.destroy();
        }
    }

    fn exit(&self) {
        self.app.exit(0);
    }
}

fn theme_of(name: &str) -> ThemeDto {
    match name {
        "light" => ThemeDto::Light,
        "dark" => ThemeDto::Dark,
        _ => ThemeDto::System,
    }
}

impl Outbox for TauriHost {
    fn emit(&self, target: Target, event: Event) {
        let sent = match (event, target) {
            (Event::BinderChanged { tree }, Target::Window(label)) => BinderChanged {
                tree: BinderDto::from(&tree),
            }
            .emit_to(&self.app, label),
            (Event::PrefsChanged { theme, zoom }, _) => PrefsChanged {
                theme: theme_of(&theme),
                zoom,
            }
            .emit(&self.app),
            // The other events (document, menu, flush) arrive with the tickets that send them.
            _ => Ok(()),
        };
        if let Err(err) = sent {
            eprintln!("could not send an event: {err}");
        }
    }
}
