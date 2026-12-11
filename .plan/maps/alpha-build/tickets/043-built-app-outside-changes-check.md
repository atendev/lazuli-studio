---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T07:20:00Z
---

## Question

Check the outside-change handling in the built app with a real Project: editing the open Document in another editor reloads it silently, an overlapping edit shows the File changed outside Lazuli dialog, each choice leaves the chosen text on disk and a snapshot of the other in `.lazuli/snapshots/`, and deleting the open file shows the missing-Document state with Recreate file.

## Decisions used

- [UI outside changes](./023-ui-outside-changes.md): the built-app Done test was narrowed to Rust, Vitest and Playwright proof, because xdotool cannot drive the built app and the host has no tauri-driver.

## Tests

- The tauri-driver smoke suite (ticket 028) covers the outside edit, the overlapping edit with both choices, and delete then Recreate file.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers the checks above.

## Notes

Surfaced by ticket 023. Fold into ticket 028's smoke suite or ticket 030's manual checklist, like tickets 036 to 038.
