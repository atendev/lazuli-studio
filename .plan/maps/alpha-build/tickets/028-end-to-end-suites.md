---
type: task
blocked_by: ["013", "015", "016", "017", "022", "023", "024", "025", "026", "002", "032"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T05:36:00Z
---

## Question

Build the end-to-end suites: mocked Playwright flows for every v0.1.0 flow, and the tauri-driver smoke suite on the real app.

## Decisions used

- [Testing and release](../../alpha-planning/tickets/009-testing-and-release.md): End to end (the mocked IPC injection, the smoke suite checking disk results, the `CI=true` no-skip rule).

## Tests

- Mocked Playwright specs on WebKit, one per flow: New project, open, binder add, rename, reorder and trash, put back, Empty Trash, edit and save, switch Documents, find and replace, the conflict dialog, the Save failed dialog, focus mode, theme and zoom.
- tauri-driver + WebdriverIO smoke on the built app under xvfb, checking the disk: a new Project makes the expected folder, an edit saves, a rename renames the file and rewrites a link, and an outside edit reloads.
- The smoke suite runs the installed `.deb` and the AppImage in ticket 029, so its entry point takes the app path as an argument.

## Done when

- [ ] Every flow in the v0.1.0 scope has a mocked spec, and the smoke suite covers the four disk checks.
- [ ] **Done test:** `bun run ci` passes locally with Xvfb and WebKitWebDriver installed, and the same job is green on GitHub.
