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

## Answer

Row 33 was stale. Empty Trash… has never been a File item: `menu.rs` puts it last in the Edit menu, and the in-app menu and the macOS native menu are both built from that table, as `docs/v010-scope.md` sets out. Row 33 now says Edit > Empty Trash…, and the `verify-lazuli` driver takes that route. No app code changed.

The silent context menu from the finding is expected: the Trash row's "Empty Trash…" is disabled while the Trash is empty (`Binder.tsx`, ticket 080).

The `binder` group passed rows 30 to 34 on an AppImage built from this branch. Excluded: adding a second Empty Trash… item to the File menu, which would change the settled menu table.

Timing: wall 8m, active 7m, user 0s, wait 50s, blocked 0s | implement 4m, audit 1m (2 rounds), fix 1m | tools 38 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 128k | cost $0.85 sonnet-5-6 + $0.43 opus-5-5
