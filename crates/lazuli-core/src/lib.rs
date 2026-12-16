//! Lazuli core. Owns every disk read and write for a Project and has no Tauri dependency.

pub mod app_state;
pub mod atomic;
pub mod binder;
pub mod document;
pub mod error;
pub mod events;
pub mod frontmatter;
pub mod index;
pub mod journal;
pub mod links;
pub mod merge;
pub mod names;
pub mod project;
pub mod reconcile;
pub mod snapshots;
pub mod sync;
pub mod watch;

pub use error::CoreError;
pub use events::{Event, EventSink};

/// The core's version, the same as the workspace version.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_is_a_semver_triplet() {
        let parts: Vec<&str> = VERSION.split('.').collect();
        assert_eq!(parts.len(), 3);
        assert!(parts.iter().all(|p| p.parse::<u64>().is_ok()));
    }
}
