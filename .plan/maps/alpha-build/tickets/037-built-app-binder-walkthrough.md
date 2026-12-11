---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T06:08:00Z
---

## Question

Walk through the Binder in the built app: add a Folder and two Documents, rename one, drag it into the Folder, trash it, put it back and empty the Trash, checking the files on disk after each step.

## Decisions used

- [UI Binder](./016-ui-binder.md): the built-app Done test was narrowed to the Rust and Playwright proof, because the isolated KWin session could not be driven (xdotool hits a Remote Control permission prompt).

## Tests

- The tauri-driver smoke suite (ticket 028) runs the walkthrough on the built app and compares the Project folder on disk with the Binder after each step.

## Done when

- [x] The smoke suite or the release checklist (ticket 030) covers the walkthrough above.

## Notes

Surfaced by ticket 016. Fold it into ticket 028's smoke suite or ticket 030's manual checklist, like ticket 036.

## Answer

The smoke suite covers the walkthrough in a new spec, `apps/desktop/tests/smoke/binder.spec.ts`, so it needs no release-checklist entry. One Project, seven steps: new Project, add a Folder and two Documents, rename, drag into the Folder, Move to Trash, Put Back, then trash a second Document and Empty Trash. After every step the spec waits until the Binder rows, the files on disk and `binder.json` list the same Items, then asserts they are equal. The file's text is checked after the rename, move and put back.

Three steps do not use a plain pointer, because WebKitGTK and the OS block them:

- **Drag**: the page gets `dragstart`, `dragover`, `drop` and `dragend` events, so the Binder's own handlers and `item_move` run. WebDriver pointer actions may not fire HTML5 drag events in WebKitGTK.
- **Row menus**: a `contextmenu` event opens the menu and the item is really clicked.
- **Empty Trash**: the menu item opens a blocking native confirmation that WebDriver cannot answer, so the spec calls the `trash_empty` command the confirmation leads to. Rust tests cover the confirmation.

Excluded: extending `project.spec.ts` (two sibling tickets edit the smoke files) and a manual checklist entry. The spec has not run here (no WebKitWebDriver, tauri-driver or Xvfb); the in-page scripts ran on Chromium against the mocked Binder, the disk layout was checked with the real core through the CLI, and the first real run is CI's Linux job. Report: [037 report](../assets/037-built-app-binder-walkthrough-report.md).

Timing: wall 5m, active 5m, user 0s, wait 0s, blocked 0s | implement 4m, audit 37s (1 round) | tools 38 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 132k | cost $1.48 sonnet-5-5 + $0.01 haiku-5-5
