---
type: task
blocked_by: ["122"]
assets: ["118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview-report.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T09:17Z
---

## Question

With drags starting on WebKitGTK, is the Binder drag ghost still undimmed and does a null `relatedTarget` on `dragleave` leave the drop line steady on the unmodified Binder?

## What is known

- [118](./118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview.md) measured the ghost on a harness with the focus redirect off: not dimmed. A null `relatedTarget` mid-drag with the pointer over the Binder was never seen, so that half is open.

## Done when

- [ ] The ghost and the drop line are checked on the real, unmodified Binder, with a fix ticket if either fails.
