---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T06:08:00Z
---

## Question

Check the editor in the built app: type a sentence, wait 1 s, and the file on disk holds it byte for byte with no other change; an unedited open and close leaves the file's modified time unchanged; SIGTERM with a dirty Document flushes the save and then exits.

## Decisions used

- [UI editor base](./017-ui-editor-base.md): the built-app Done test was narrowed to Rust, Vitest and Playwright proof, because the isolated KWin session could not be driven. The byte-for-byte and unchanged-mtime Rust proof is `crates/lazuli-core/tests/document.rs`.
- [Flush on SIGTERM and OS exit](./035-flush-on-sigterm-and-os-exit.md): the Rust stub tests cover the exit after a `flush_done` answer. A built debug app logged `flush_request` after SIGTERM, but the exit-after-answer path was not seen in the built app.

## Tests

- The tauri-driver smoke suite (ticket 028) types into the editor of the built app, waits 1 s and compares the file on disk, checks the mtime across an unedited open and close, and sends SIGTERM to an app with a dirty Document on Linux.

## Done when

- [x] The smoke suite or the release checklist (ticket 030) covers the three checks above.

## Notes

Surfaced by tickets 017 and 035. Fold it into ticket 028's smoke suite or ticket 030's manual checklist, like tickets 036 and 037.

Timing: wall 2m, active 2m, user 0s, wait 0s, blocked 0s | setup 1m, audit 1m (1 round) | tools 23 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 102k | cost $0.75 sonnet-5-5 + $0.01 haiku-5-5

## Answer

The three checks are in the smoke suite as `apps/desktop/tests/smoke/editor.spec.ts`. A typed sentence is compared byte for byte with the file, again after 2.5 s. Two files set to an old mtime keep mtime and bytes across open, switch and close. SIGTERM with unsaved text must leave the text on disk and the app process gone. The process is found by `proc.ts`, which needs command name `lazuli-desktop` and this run's `LAZULI_DATA_DIR` in its environment, so nothing else can be signalled. `scripts/smoke-process.test.ts` tests that helper. The smoke suite has not run on this host, so CI's Linux job is the first real run. Report: `assets/038-built-app-editor-save-and-exit-check-report.md`. Excluded: the release checklist (030) route, and a separate spec file for SIGTERM until CI shows a teardown problem.
