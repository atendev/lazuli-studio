//! Square window corners where no compositor runs. A transparent window shows black there, so the
//! rounded corners the page draws would be black.

/// Laid over the design tokens while the screen is not composited.
#[cfg(any(target_os = "linux", test))]
const SQUARE_CORNERS: &str = ":root { --lz-radius-window: 0px !important; }";

/// Keeps `window`'s corners square while no compositor runs, also when one starts or stops later.
#[cfg(target_os = "linux")]
pub fn follow_compositor(window: &tauri::WebviewWindow) {
    let result = window.with_webview(|webview| {
        use gtk::gdk;
        use gtk::glib::{self, prelude::ObjectExt};
        use gtk::prelude::WidgetExt;
        let view = webview.inner();
        let Some(screen) = gdk::Screen::default() else {
            return;
        };
        set_corners(&view, screen.is_composited());
        let weak = view.downgrade();
        let handler = screen.connect_composited_changed(move |screen| {
            if let Some(view) = weak.upgrade() {
                set_corners(&view, screen.is_composited());
            }
        });
        let handler = std::cell::Cell::<Option<glib::SignalHandlerId>>::new(Some(handler));
        view.connect_destroy(move |_| {
            if let Some(handler) = handler.take() {
                screen.disconnect(handler);
            }
        });
    });
    if let Err(err) = result {
        eprintln!("could not follow the compositor: {err}");
    }
}

#[cfg(target_os = "linux")]
fn set_corners(view: &webkit2gtk::WebView, composited: bool) {
    use webkit2gtk::{
        UserContentInjectedFrames, UserContentManagerExt, UserStyleLevel, UserStyleSheet,
        WebViewExt,
    };
    let Some(content) = view.user_content_manager() else {
        return;
    };
    content.remove_all_style_sheets();
    if !composited {
        content.add_style_sheet(&UserStyleSheet::new(
            SQUARE_CORNERS,
            UserContentInjectedFrames::TopFrame,
            UserStyleLevel::User,
            &[],
            &[],
        ));
    }
}

#[cfg(not(target_os = "linux"))]
pub fn follow_compositor(_window: &tauri::WebviewWindow) {}

#[cfg(test)]
mod tests {
    use super::SQUARE_CORNERS;

    /// The sheet works only while it names the token the window's corners are drawn with.
    #[test]
    fn square_corners_override_the_window_radius_token() {
        let tokens = include_str!("../../../../design-system/tokens.css");
        let css = include_str!("../../src/titleBar.css");
        assert!(SQUARE_CORNERS.contains("--lz-radius-window"));
        assert!(tokens.contains("--lz-radius-window:"));
        assert!(css.contains("var(--lz-radius-window)"));
    }
}
