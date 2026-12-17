---
type: task
blocked_by: []
assets: ["082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T08:36Z
---

## Question

Does the Binder drag ghost stay undimmed and does a null relatedTarget on dragleave leave the drop line steady on the real Tauri webview?

## What is known

- Surfaced by [082](./082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move.md): Vitest on chromium cannot show the webview behaviour. Likely needs a built app; may end as a note, like [109](./109-confirm-the-binder-rename-escape-vs-blur-on-the-tauri-webview.md). Run it with 109.

## Done when

- [ ] The result is written down, with a fix ticket if the ghost is dimmed or the line flickers, or the ticket ends as a note saying it could not run here.
