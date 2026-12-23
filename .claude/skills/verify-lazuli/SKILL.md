---
name: verify-lazuli
description: "Drive a built Lazuli desktop app (AppImage or raw binary) in an isolated virtual KWin session and re-run the automated rows of docs/release-checklist.md: real pointer and key input, Mozc through fcitx5, native GTK dialogs, Obsidian round trip, with screenshots and a pass/fail report. Use before a release, after a recut, or to re-prove one row."
---

# verify-lazuli

Lazuli is a Tauri 2 desktop app (Rust shell, WebKitGTK webview, CodeMirror editor). Users touch a native window with an in-app menu bar. This skill starts the **built** app the way a user would and drives it through the compositor's input, so it exercises the same paths as a person at the keyboard. It covers every row of `docs/release-checklist.md` except the few listed under "Not automated".

## Launch

```sh
.claude/skills/verify-lazuli/scripts/run.sh <Lazuli.AppImage> --out <evidence dir> --release-dir <dir with SHA256SUMS and the .deb> [group ...]
```

- Groups: `setup text ime menus window binder edge dnd obsidian dialect` (default all, about 25 minutes). One fresh compositor per group.
- `--release-dir` is optional. With it, setup row S1 checks the checksums and the `.deb` binary is run for row 18's raw-binary half. Download it with `gh release download v0.1.0 -D <dir>`.
- Ready means: the app window is in KWin's window list, the WebKit inspector lists its page, and the group's first screenshot shows the UI. Each group starts from an empty data dir and a scratch Project made by the group.
- Output: `<out>/report.md` (table), `results.jsonl`, `shots/*.png`, per-group `task-*.log`, `kwin-*.log`, app logs.
- The session's temp folder goes under `$TMPDIR` (default `/tmp`). A full `/tmp` quota leaves the session's files empty and the group hangs; set `TMPDIR=/dev/shm/<dir>` then.
- Needs on the host: `kwin_wayland`, `dbus-run-session`, `spectacle`, `ffmpeg`, `python3` (standard library only), `bun` (chapter script), `fcitx5` + `fcitx5-mozc` (ime), `bwrap` (row 9), `dolphin` (row 28), `konsole` (row 29 control), `obsidian` (rows 22 to 26, dialect), `busctl`.

## Isolation (hard rules, from the user's CLAUDE.md)

- `vd.sh` starts `kwin_wayland --virtual --no-global-shortcuts` inside `dbus-run-session` with private `HOME` and `XDG_*`, a unique socket `wl-verify-*`, and `XwaylandEisNoPrompt=true`. It never touches the user's compositor, screen, lock or power settings.
- The virtual session shares the host's loopback, so the WebKit inspector and Obsidian's debug port are picked free for each group. Runs can go in parallel. `VERIFY_INSPECTOR_PORT` pins the inspector port; never give two runs the same one.
- Input goes in through KWin's `org_kde_kwin_fake_input` on that private socket (`vlib.FakeInput` refuses any other socket). No uinput, ydotool, or xdotool on the real display.
- Cleanup stops only what the session started: processes whose environment carries this session's unique `VD_SOCK` value. Never `pkill` by name, never a parent PID. `run.sh` removes its temp folder on exit; evidence lives in `--out`.
- Afterwards: `pgrep -a kwin` must show only the user's `--socket wayland-1` compositor, and `ls /tmp | grep verify-lazuli-vd` must be empty.

## Doctor

Before trusting a failure, check the harness: `run.sh <AppImage> --out /tmp/x setup`. S2 (window opens) and S4 (New project dialog) must pass. If not, read `task-setup.log` and `kwin-setup.log`; a missing `fake_input` global or a dead inspector port is a harness problem, not a product failure.

## Drive

- `scripts/vlib.py`: `FakeInput` (click, key chords, type, drag, wheel), `windows()` and `set_geometry()` through KWin scripts, `shot()` (spectacle), pixel helpers (`region`, `count_colour`), `App` (launch, stop only its own process group) and `Page` (WebKit remote inspector, `WEBKIT_INSPECTOR_HTTP_SERVER`).
- `scripts/ctx.py`: `Run` context (app + window + page), `make_project`, `treeitem`, `menu`, `set_theme`.
- Stable handles: Binder rows are `[role=treeitem]` with an `aria-label`; the in-app menu is `[role=menubar]` / `[role=menuitem]`; the editor is `.cm-content` with `.cm-line`; dialogs are `[role=dialog]`.
- Rows live in `scripts/rows_<group>.py`; each calls `check(row, condition, how, ok_text, fail_text, evidence)`.

## Evidence and proof standards

- The inspector is read-only here: it finds elements, reads values, installs timers for frame and latency measurement. Every click and key is real input through the compositor.
- A pass needs the user path (menu, drag, key) and a measured end state: pixels in a screenshot, a file on disk, a DOM value, a KWin window property. Where a check could pass trivially, there is a control (row 28 proves the drag was live with a drag-icon pixel count; row 29 uses a decorated control window).
- Open the screenshots named in the report before believing a pass. Several rows were corrected after looking.
- Frame and latency numbers (rows 18 to 20) come from a software renderer; thresholds are set for that and stated in the row.

## Cleanup

`run.sh` ends every session itself (see Isolation). To clean by hand after a crash: list processes whose `/proc/<pid>/environ` holds `VD_SOCK=wl-verify-`, stop those, and remove `/tmp/verify-lazuli-vd.*`. Evidence is never removed.

## Not automated

See "Remaining human steps" in `.plan/maps/alpha-build/assets/verify-lazuli-report.md` and the Pass column of `docs/release-checklist.md`. Features and gotchas per area: `features/README.md`.
