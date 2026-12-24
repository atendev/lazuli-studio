//! Where a restored window goes. Pure, so it is tested without a display. All values are physical pixels.

/// A monitor's area in the desktop's coordinates.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

impl Rect {
    pub const fn new(x: i32, y: i32, width: u32, height: u32) -> Rect {
        Rect {
            x,
            y,
            width,
            height,
        }
    }
}

/// Whether windows on a display report where they really are. Wayland hides window positions, so
/// tao reports every move there as (0, 0); a saved position from that would overwrite a real X11 one.
///
/// `display_type` is the GObject type name of GDK's default display (`GdkWaylandDisplay`,
/// `GdkX11Display`), which is the backend GDK really runs. `GDK_BACKEND=x11` on a Wayland session gives
/// `GdkX11Display`, so a session variable is never the thing to ask. `None` is a desktop with no GTK.
pub fn display_reports_position(display_type: Option<&str>) -> bool {
    !display_type.is_some_and(|name| name.contains("Wayland"))
}

/// How much larger than its size in page pixels a window must be, so the page gets that many. On X11
/// WebKit zooms the page by the screen's text DPI over 96, which GTK does not apply to window sizes.
/// `dpi` is GDK's screen resolution, -1 when nothing set one.
pub fn text_scale(display_type: Option<&str>, dpi: f64) -> f64 {
    let x11 = display_type.is_some_and(|name| name.contains("X11"));
    if x11 && dpi > 0.0 {
        dpi / 96.0
    } else {
        1.0
    }
}

/// The window size for a page size. An enlarged window is held inside `area`, the monitor's work area.
pub fn window_size(page: (u32, u32), scale: f64, area: Option<(u32, u32)>) -> (u32, u32) {
    let scaled = |side: u32| (f64::from(side) * scale).round() as u32;
    let size = (scaled(page.0), scaled(page.1));
    match area {
        Some(area) if scale > 1.0 => (size.0.min(area.0), size.1.min(area.1)),
        _ => size,
    }
}

/// The page size inside a window, the reverse of [`window_size`].
pub fn page_size(window: (f64, f64), scale: f64) -> (u32, u32) {
    (
        (window.0 / scale).round() as u32,
        (window.1 / scale).round() as u32,
    )
}

/// The part of a window's top edge that must sit on a monitor for the window to be grabbed.
const STRIP_HEIGHT: i64 = 32;
/// How much of the strip's width and height must be on one monitor.
const MIN_VISIBLE: (i64, i64) = (120, 16);

fn overlap(a_start: i64, a_len: i64, b_start: i64, b_len: i64) -> i64 {
    ((a_start + a_len).min(b_start + b_len) - a_start.max(b_start)).max(0)
}

/// Whether enough of a window's title strip is on some monitor to grab it.
pub fn title_strip_visible(position: (i32, i32), width: u32, monitors: &[Rect]) -> bool {
    monitors.iter().any(|m| {
        let across = overlap(
            i64::from(position.0),
            i64::from(width),
            i64::from(m.x),
            i64::from(m.width),
        );
        let down = overlap(
            i64::from(position.1),
            STRIP_HEIGHT,
            i64::from(m.y),
            i64::from(m.height),
        );
        across >= MIN_VISIBLE.0.min(i64::from(width)) && down >= MIN_VISIBLE.1
    })
}

/// Centres a window on a monitor, never past the monitor's top-left corner.
fn centred(size: (u32, u32), monitor: Rect) -> (i32, i32) {
    let x = i64::from(monitor.x) + (i64::from(monitor.width) - i64::from(size.0)) / 2;
    let y = i64::from(monitor.y) + (i64::from(monitor.height) - i64::from(size.1)) / 2;
    (
        x.max(i64::from(monitor.x)) as i32,
        y.max(i64::from(monitor.y)) as i32,
    )
}

/// Where to put a window: its saved position when its title strip is on a monitor, else centred on the
/// first monitor. `None` means leave the position to the system (nothing saved, or no monitor known).
pub fn place(saved: Option<(i32, i32)>, size: (u32, u32), monitors: &[Rect]) -> Option<(i32, i32)> {
    let saved = saved?;
    let first = monitors.first()?;
    if title_strip_visible(saved, size.0, monitors) {
        Some(saved)
    } else {
        Some(centred(size, *first))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_wayland_display_reports_no_real_position() {
        assert!(!display_reports_position(Some("GdkWaylandDisplay")));
    }

    #[test]
    fn an_x11_display_reports_a_real_position() {
        assert!(display_reports_position(Some("GdkX11Display")));
    }

    #[test]
    fn no_gtk_display_means_a_desktop_that_reports_positions() {
        // Windows and macOS have no GTK display; so does a headless test run.
        assert!(display_reports_position(None));
        assert!(display_reports_position(Some("GdkQuartzDisplay")));
    }

    use super::*;

    #[test]
    fn x11_text_dpi_scales_the_window() {
        assert_eq!(text_scale(Some("GdkX11Display"), 144.0), 1.5);
        assert_eq!(text_scale(Some("GdkX11Display"), -1.0), 1.0);
        assert_eq!(text_scale(Some("GdkWaylandDisplay"), 144.0), 1.0);
        assert_eq!(text_scale(None, 144.0), 1.0);
    }

    #[test]
    fn a_scaled_window_stays_inside_the_work_area() {
        let area = Some((1920, 1040));
        assert_eq!(window_size((1100, 800), 1.5, area), (1650, 1040));
        assert_eq!(window_size((480, 320), 1.5, area), (720, 480));
        assert_eq!(window_size((1100, 800), 1.5, None), (1650, 1200));
        assert_eq!(window_size((2000, 800), 1.0, area), (2000, 800));
    }

    #[test]
    fn a_scaled_size_saves_as_the_page_size_it_came_from() {
        for scale in [1.0, 1.25, 1.5, 1.875] {
            for width in 480..600 {
                let (window, _) = window_size((width, 320), scale, None);
                assert_eq!(page_size((f64::from(window), 320.0), scale).0, width);
            }
        }
    }

    const MAIN: Rect = Rect::new(0, 0, 1920, 1080);
    const LEFT: Rect = Rect::new(-1280, 0, 1280, 1024);

    #[test]
    fn a_window_on_a_monitor_stays_where_it_was() {
        assert_eq!(
            place(Some((100, 80)), (1100, 800), &[MAIN]),
            Some((100, 80))
        );
    }

    #[test]
    fn a_window_on_a_second_monitor_stays_when_that_monitor_is_there() {
        assert_eq!(
            place(Some((-1200, 50)), (1100, 800), &[LEFT, MAIN]),
            Some((-1200, 50))
        );
    }

    #[test]
    fn a_window_on_an_unplugged_monitor_moves_to_the_first_monitor_centred() {
        assert_eq!(
            place(Some((-1200, 50)), (1100, 800), &[MAIN]),
            Some((410, 140))
        );
    }

    #[test]
    fn a_window_far_off_every_monitor_is_reset() {
        assert_eq!(
            place(Some((50_000, 90_000)), (1100, 800), &[MAIN]),
            Some((410, 140))
        );
    }

    #[test]
    fn a_window_with_only_its_edge_showing_is_reset() {
        // 10 px of the left edge on the monitor: the title bar cannot be grabbed.
        assert_eq!(
            place(Some((1910, 100)), (1100, 800), &[MAIN]),
            Some((410, 140))
        );
        // Title bar above the monitor.
        assert_eq!(
            place(Some((100, -400)), (1100, 800), &[MAIN]),
            Some((410, 140))
        );
    }

    #[test]
    fn a_window_dragged_mostly_off_but_still_grabbable_stays() {
        assert_eq!(
            place(Some((1800, 100)), (1100, 800), &[MAIN]),
            Some((1800, 100))
        );
    }

    #[test]
    fn nothing_saved_or_no_monitors_leaves_it_to_the_system() {
        assert_eq!(place(None, (1100, 800), &[MAIN]), None);
        assert_eq!(place(Some((10, 10)), (1100, 800), &[]), None);
    }

    #[test]
    fn a_window_bigger_than_the_monitor_is_centred_at_the_monitor_corner() {
        assert_eq!(
            place(Some((90_000, 0)), (3000, 2000), &[MAIN]),
            Some((0, 0))
        );
    }

    #[test]
    fn the_title_strip_is_what_must_show() {
        assert!(title_strip_visible((100, 100), 1000, &[MAIN]));
        assert!(!title_strip_visible((-2000, 100), 1000, &[MAIN]));
    }
}
