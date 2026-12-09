---
type: grilling
blocked_by: []
assets: []
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T22:33:14Z
---

## Question

Which parts of the app window does v0.1.0 ship, and which features in each? Settled: native projects only, New project with one blank template, binder add, rename, reorder and trash, Markdown editing with safe saves. Open: inspector (synopsis, notes, metadata), status bar counts, focus mode, split editor, Scrivenings, corkboard, outline, command palette, settings, light and dark theme switch.

## Done when

- [x] Each panel and feature is marked v0.1.0, later, or out.
- [x] `docs/needed-screens.md` matches the list: v0.1.0 rows confirmed, others marked later.

## Answer

Decided with the user in a three-round grilling, 2026-12-09. The full list is [docs/v010-scope.md](../../../../docs/v010-scope.md). Decision report and audit: [assets/007-v010-feature-scope-report.md](../assets/007-v010-feature-scope-report.md).

- **v0.1.0 ships:** the OS title bar and a native menu bar (File, Edit, View, Help); one window per Project, several open at once, a Project already open comes forward, closing the last window quits, launch reopens every Project open at quit; restore of the open Document, cursor, scroll, Binder folds, window size and Binder width; a Binder with icon and title rows that can be resized and hidden; a breadcrumb above one editor pane; find and replace in the open Document; a status bar with the Document word count and save state; basic focus mode (full screen, fading Esc hint, faint Document word count footer); theme that follows the OS with a View menu override (System, Light, Dark); zoom for editor text size.
- **Word count** counts what a reader sees: no frontmatter, Markdown marks, link targets or `%%` notes; footnote text counts.
- **Later:** inspector (synopsis, metadata, notes, snapshots), corkboard, outline, view tabs, Scrivenings, split editor, command palette, settings window, editor font choice, project-wide search, session words, targets, selection and character counts, Binder word counts, toolbar and Compile button, typewriter scrolling and dimming.
- **Out** (Obsidian integration, already out of scope): linked vault notes, vault sync state, the palette's vault notes group, vault link rows in the Binder.
- **Left to other tickets:** the save state's values and the save menu items (core architecture), where restore state is stored (project format), and whether the core or the UI counts words (core architecture). Two save dialogs are marked in `docs/needed-screens.md` by the main thread, not the user: "File changed outside Lazuli" is v0.1.0 (outside edits can happen at any time; the core architecture ticket picks its choices), and "Close with unsaved changes prompt" is later (auto-save makes it unneeded; the core architecture ticket moves it to v0.1.0 if it picks explicit saves).
- **Screens:** `docs/needed-screens.md` adds the v0.1.0 app window, v0.1.0 focus mode, the find and replace bar and the About dialog as v0.1.0, and marks the full app window, corkboard, outline, full focus mode, inspector, Scrivenings, split editor, command palette, settings window and project search as later.

Excluded: a custom title bar, a single-window app, a settings window in v0.1.0, and pulling synopsis, label and status storage into v0.1.0.

Timing: wall 33m, active 8m, user 23m, wait 23s, blocked 0s | grill 25m, implement 57s, audit 6m (5 rounds) | tools 71 (12 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 156k | cost $2.97 opus-5-5 + $0.03 haiku-5-5
