---
type: task
blocked_by: []
assets: [verify-lazuli-report.md]
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T09:38:58Z
---

## Question

Why does the in-app File menu on Linux have no Empty Trash item, when release-checklist row 33 and the native menu (`menu.rs`) have one?

## What is known

- Found by `verify-lazuli` (row 33): File menu items in the v0.1.0 AppImage are New Project…, Open Project…, Open Recent, New Document, New Folder, Save, Close Window, Quit. `Binder.tsx` also offers "Empty Trash…" in a context menu and `ProjectWindow.tsx` shows "The Trash is already empty." for an empty Trash. The row's route, File > Empty Trash, does not exist in the in-app menu.
- The Trash row's context menu does offer "Empty Trash…". Choosing it on an empty Trash showed no "The Trash is already empty." text within a second (the status bar only said Saved). That is unexplained: the toast may be on another path, or the context-menu route may not reach it. The pass path of row 33 has not been exercised yet.
- Either the in-app menu (ticket 062) dropped the item by mistake, or row 33 is stale and should name the Trash row's context menu.
- Re-run: `run.sh <AppImage> binder`.

## Done when

- [ ] Empty Trash… is in the in-app File menu, or row 33 is rewritten to the route that exists, and the `binder` group passes row 33.
