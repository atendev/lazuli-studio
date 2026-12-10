//! What the core reports. The desktop app forwards events to windows and the CLI prints them.

use serde::{Deserialize, Serialize};
use std::sync::Mutex;

/// The Binder tree sent with `binder_changed`. The binder module swaps in its typed tree.
pub type BinderTree = serde_json::Value;

/// A menu item the UI handles itself.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MenuAction {
    Save,
    Undo,
    Redo,
    Find,
    Replace,
    Rename,
    MoveToTrash,
    NewDocument,
    NewFolder,
    FocusMode,
    HideBinder,
}

/// The six events from `docs/core-architecture.md`, core or shell to window.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "event", rename_all = "snake_case")]
pub enum Event {
    /// After any reconcile or binder action; the whole tree.
    BinderChanged { tree: BinderTree },
    /// An outside change to the window's open Document.
    DocumentChanged {
        id: String,
        text: String,
        hash: String,
    },
    /// The open Document vanished.
    DocumentMissing { id: String },
    /// To every window, after any window changes them.
    PrefsChanged { theme: String, zoom: f64 },
    /// A menu item the UI handles.
    Menu { action: MenuAction },
    /// Before a close or quit; the UI saves and answers `flush_done(token, ok)`.
    FlushRequest { token: u64 },
}

/// Where the core sends events.
pub trait EventSink: Send + Sync {
    fn emit(&self, event: Event);
}

/// A sink that keeps every event, for tests.
#[derive(Debug, Default)]
pub struct RecordingSink {
    events: Mutex<Vec<Event>>,
}

impl RecordingSink {
    /// A copy of everything recorded so far, oldest first.
    pub fn events(&self) -> Vec<Event> {
        self.events.lock().unwrap().clone()
    }

    /// Everything recorded so far, leaving the record empty.
    pub fn take(&self) -> Vec<Event> {
        std::mem::take(&mut *self.events.lock().unwrap())
    }
}

impl EventSink for RecordingSink {
    fn emit(&self, event: Event) {
        self.events.lock().unwrap().push(event);
    }
}
