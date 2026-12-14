//! Sizes and decoration of each window kind. Pure, so it is tested without a display.

/// The height of the bar the page draws in place of the OS title bar.
const TITLE_BAR: u32 = 38;

/// Whether the page draws the title bar. macOS keeps the OS one.
pub const OWN_CHROME: bool = !cfg!(target_os = "macos");

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    /// A Project window or the start window.
    Main,
    About,
    Shortcuts,
}

pub const ABOUT: &str = "about";
pub const SHORTCUTS: &str = "shortcuts";

impl Kind {
    pub fn of(label: &str) -> Kind {
        match label {
            ABOUT => Kind::About,
            SHORTCUTS => Kind::Shortcuts,
            _ => Kind::Main,
        }
    }

    /// Whether the window shows the menu strip, where the platform draws one inside windows.
    pub fn menu_strip(self) -> bool {
        self == Kind::Main
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Chrome {
    pub decorations: bool,
    /// The default page size, bar included.
    pub size: (u32, u32),
    pub min_size: Option<(u32, u32)>,
}

pub fn chrome(kind: Kind, own: bool) -> Chrome {
    let bar = if own { TITLE_BAR } else { 0 };
    let (size, min_size) = match kind {
        Kind::Main => ((1100, 800), own.then_some((480, 320))),
        Kind::About => ((360, 330 + bar), None),
        Kind::Shortcuts => ((420, 540 + bar), Some((360, 320 + bar))),
    };
    Chrome {
        decorations: !own,
        size,
        min_size,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn own_chrome_drops_decorations_and_adds_the_bar_to_fixed_sizes() {
        let about = chrome(Kind::About, true);
        assert_eq!((about.decorations, about.size), (false, (360, 368)));
        let shortcuts = chrome(Kind::Shortcuts, true);
        assert_eq!(shortcuts.size, (420, 578));
        assert_eq!(shortcuts.min_size, Some((360, 358)));
        assert_eq!(chrome(Kind::Main, true).min_size, Some((480, 320)));
    }

    #[test]
    fn macos_windows_are_unchanged() {
        assert_eq!(
            chrome(Kind::About, false),
            Chrome {
                decorations: true,
                size: (360, 330),
                min_size: None
            }
        );
        assert_eq!(chrome(Kind::Shortcuts, false).min_size, Some((360, 320)));
        assert_eq!(chrome(Kind::Main, false).min_size, None);
    }

    #[test]
    fn only_project_and_start_windows_show_the_menu_strip() {
        assert!(Kind::of("main").menu_strip());
        assert!(Kind::of("project-2").menu_strip());
        assert!(!Kind::of(ABOUT).menu_strip());
        assert!(!Kind::of(SHORTCUTS).menu_strip());
    }

    /// Tauri applies a deny to every window, so a deny meant for one window turns the command off
    /// in all of them.
    #[test]
    fn no_capability_denies_a_command() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("capabilities");
        for entry in std::fs::read_dir(dir).unwrap() {
            let path = entry.unwrap().path();
            let text = std::fs::read_to_string(&path).unwrap();
            assert!(!text.contains(":deny-"), "{}", path.display());
        }
    }
}
