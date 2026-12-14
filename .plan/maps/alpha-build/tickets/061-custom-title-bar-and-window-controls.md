---
type: task
blocked_by: ["060"]
assets: []
---

## Question

Turn off OS decorations and build the title bar and window controls that ticket 060 picked, in every window it lists.

## What is known

- Windows are built in `apps/desktop/src-tauri/src/host.rs` (`create_window`, About, shortcuts).
- The webview needs window permissions in `src-tauri/capabilities/` for drag, minimise, maximise and close. Today only the shortcuts window may close itself.
- The close button must go through the same flush path as File > Close Window, so unsaved text is written first.
- Window size restore (tickets 026, 042, 050) must still work without decorations.

Skills: `blast-radius`, `tdd` for shell logic.

## Done when

- [ ] No window shows the OS title bar, and each matches the picked design in light and dark.
- [ ] Drag, edge resize, maximise and close work on KDE Wayland and with `GDK_BACKEND=x11`, checked by the user.
- [ ] Closing with a dirty Document saves it, proved by a built-app spec.
- [ ] Window size still restores, and CI passes.
