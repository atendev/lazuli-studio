---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T08:30:00Z
---

## Question

Check the Save failed path in the built app: making the Project folder read-only mid-session shows the dialog, Save a copy writes the text elsewhere, and Close anyway leaves a snapshot in the app-data `rescue/` folder.

## Decisions used

- [UI save failures](./024-ui-save-failures.md): the built-app Done test was narrowed to Vitest, Playwright and a real-disk Rust test (skipped when run as root).

## Tests

- The tauri-driver smoke suite (ticket 028) or the release checklist (ticket 030) makes the folder read-only, checks the dialog, Save a copy and the `rescue/` snapshot.

## Done when

- [x] The smoke suite or the release checklist covers the checks above.

## Notes

Surfaced by ticket 024. The Save failed design was chosen in auto mode and the user has not reviewed it; the `docs/needed-screens.md` row says so.

## Answer

`apps/desktop/tests/smoke/savefailed.spec.ts` covers the check in the tauri-driver smoke suite: it locks the Project folders read-only mid-session, checks the Save failed dialog, Retry, Save a copy and Close anyway into the app-data `rescue/` folder. Proven in the built app: the button, the real `save_copy` command and the copy on disk (through a proxy that answers `plugin:dialog|save`), the SIGTERM flush path, the real rescue file and the app exit. Not proven: the native GTK save dialog and its `dialog:allow-save` capability, which still needs a person at a real desktop (release checklist). No app defect found. Report: [048 report](../assets/048-built-app-save-failed-check-report.md).
