---
type: task
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T08:30:00Z
---

## Question

Check the live preview forms in the built app: a link click opens the Document, a missing link shows its status message, and a Project image renders through the Tauri asset protocol (including a `../` path and a Project with spaces in its path).

## Decisions used

- [UI live preview Obsidian forms](./019-ui-live-preview-obsidian-forms.md): the built-app Done test was narrowed to Rust, Vitest and Playwright proof. The debug app rendered the Binder on an isolated KWin, but the Remote Control prompt blocks xdotool and there is no tauri-driver.

## Tests

- The tauri-driver smoke suite (ticket 028) opens a Project with a linked Document and an image, clicks the link and checks the image loaded.

## Done when

- [ ] The smoke suite or the release checklist (ticket 030) covers the checks above.

## Notes

Surfaced by ticket 019. Ticket 041 already covers the 10k-word and restore checks.
