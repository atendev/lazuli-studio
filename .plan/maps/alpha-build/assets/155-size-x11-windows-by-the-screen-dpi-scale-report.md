# Decision report: Size X11 windows by the screen's DPI scale

Auto mode, one implementer thread. Task ticket, no grilling.

## Root cause

On X11, WebKit zooms the page by the window's GTK scale factor times GDK's screen resolution over 96. GTK sizes windows by the scale factor alone, so text DPI (`Xft.dpi`, `GDK_DPI_SCALE`) zoomed the page without enlarging the window.

Probe (GTK3 and WebKitGTK 4.1, ubuntu 24.04, Xorg dummy 1920x1080, openbox), an 800x500 window:

| Setup | gtk-xft-dpi | GDK resolution | scale factor | devicePixelRatio | page |
|---|---|---|---|---|---|
| nothing set | 96 | 96 | 1 | 1 | 800x500 |
| GDK_DPI_SCALE=1.25 | 96 | 120 | 1 | 1.25 | 640x400 |
| GDK_SCALE=2 | 96 | 96 | 2 | 2 | 800x500 |
| Xft.dpi 144 | 144 | 144 | 1 | 1.5 | 533x333 |
| Xft.dpi 144, GDK_DPI_SCALE=1.25 | 144 | 180 | 1 | 1.875 | 426x266 |
| Xft.dpi 192, GDK_SCALE=2, GDK_DPI_SCALE=0.5 | 192 | 96 | 2 | 2 | 800x500 |
| Xft.dpi 192, GDK_SCALE=2 | 192 | 192 | 2 | 4 | 400x250 |

## Decisions

| Question | Options | Choice | Who |
|---|---|---|---|
| Which value gives the factor | gtk-xft-dpi, GDK screen resolution | GDK resolution / 96; only it matches the page zoom with `GDK_DPI_SCALE` | implementer (probe) |
| Which displays | X11 only, every Linux display | X11 only (Xwayland included); Wayland is left as it was | implementer |
| What the saved size means | window px, page px | page px, as before at 1x, so a saved size holds across DPI changes | implementer |
| A scaled size larger than the screen | leave to the window manager, cap to the work area | cap to the primary monitor's work area, only when the factor is above 1 | implementer |
| DPI changing while the app runs | read once, follow it | follow GDK's `resolution` notify | implementer |
| Rounding drift of 1 px on the first relaunch (1000 to 1001) | store fractions, accept | accept; the page size is an integer and it does not drift further | implementer |
| Fix drive.py clicks at devicePixelRatio above 1 | fix, work around | fix | implementer |

## Results in the built app (Xft.dpi 144)

- openbox and xfwm4: first launch 1650x1080, page 1100x720 (the screen is 1080 high).
- GNOME X11: Mutter maximises the window, page 1280x698. GNOME Wayland at 1.5 does the same.
- All three reopen a 1000x600 window at 1001x600, the same on the third launch.
- openbox at 1x: unchanged (1100x800, then 1000x600).

Not verified: About and Keyboard Shortcuts windows at 1.5, a live DPI change, a second monitor.

## Audit

Council in single mode (Gemini weekly quota used up, Copilot at 17 credits). Round 1: claude 8 APPROVE, three minor problems.

| Problem | Outcome |
|---|---|
| After a live DPI change the next resize saves a wrong page size | rebutted: WebKit re-zooms the open page, so window / new factor is the page it now shows (reasoned, not driven) |
| The cap uses the primary monitor on every monitor | declined: only matters when monitors differ in size on X11 with a factor above 1 |
| About and Shortcuts were not driven at 1.5 | declined: same sizing function as the checked window; About is 540x552 at 1.5 and fits the screen |
