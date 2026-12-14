---
type: task
blocked_by: []
assets: []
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

- [ ] The start screen button, File > New Project and Ctrl+Alt+N all open the dialog with no picker first, and Location shows the home folder.
- [ ] Choose… still changes the location, and Create makes the Project there.
- [ ] The Vitest, Playwright, shell and built-app tests that expected a picker first are updated and pass.
