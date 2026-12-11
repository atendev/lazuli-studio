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

- [ ] The smoke suite or the release checklist (ticket 030) covers the walkthrough above.

## Notes

Surfaced by ticket 016. Fold it into ticket 028's smoke suite or ticket 030's manual checklist, like ticket 036.
