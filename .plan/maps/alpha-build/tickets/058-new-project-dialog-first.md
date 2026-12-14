---
type: task
blocked_by: []
assets: [assets/058-new-project-dialog-first-report.md]
claimed_by: wfm-alpha-build-master-1797214790
claimed_at: 2026-12-14T02:19:50Z
---

## Question

New project opens a native folder picker before the New project dialog. Open the dialog first, with the location already set to the user's home folder. The writer names the Project and changes the location only if they want to.

Asked by the user on 2026-12-13, after the release checklist. Must land before v0.1.0.

## What is known

- Start screen: `pickForNew` in `apps/desktop/src/App.tsx` calls `chooseFolder`, then opens the dialog.
- Menu and Ctrl+Alt+N: `Handler::NewProject` in `apps/desktop/src-tauri/src/shell.rs` calls `pick_folder`, then emits `NewProjectRequested { parent_dir }`.
- `NewProjectDialog.tsx` already has Name, Location with a Choose… button, and a preview of the path. Its design (ticket 015) does not change.

## Done when

- [x] The start screen button, File > New Project and Ctrl+Alt+N all open the dialog with no picker first, and Location shows the home folder.
- [x] Choose… still changes the location, and Create makes the Project there.
- [x] The Vitest, Playwright, shell and built-app tests that expected a picker first are updated and pass.

## Answer

New project now opens the dialog first, from the start screen button, File > New Project and Ctrl+Alt+N, with Location set to the home folder. The start screen reads it with Tauri's `homeDir()`; the shell sends it in `new_project_requested { parentDir }`. Choose… and Create work as before. If the OS names no home folder, both paths fall back to the old folder picker. The dialog design did not change. Excluded: remembering the last location used, and any change to the dialog.

Verified on Chromium and a virtual KWin: Vitest 525, mocked Playwright 46, Rust 422, script tests 28, and the three changed smoke specs (17 tests) on the built debug app. WebKit runs of Vitest and Playwright are left to CI. Report: [058 report](../assets/058-new-project-dialog-first-report.md).

Timing: wall 21m, active 19m, user 0s, wait 3s, blocked 0s | setup 1m, implement 12m, audit 5m (4 rounds) | tools 101 (8 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 151k | cost $3.24 sonnet-5-5 + $0.02 haiku-5-5
