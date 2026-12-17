---
type: task
blocked_by: []
assets: ["118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T09:07Z
---

## Question

Can a Binder row start a drag on WebKitGTK, by stopping the `onFocus` redirect in `Binder.tsx` from cancelling it?

## What is known

- Surfaced by [118](./118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview.md): on WebKitGTK a drag never starts from a Binder row while the `onFocus` redirect runs (0 of 4 baseline runs). Five of five variants that stop the redirect started a drag. See its [report](../assets/118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview-report.md) for the harness and variants.
- Keyboard focus on rows ([083](./083-binder-keyboard-row-focus-tooltips-and-empty-rows.md)) must keep working.

## Done when

- [ ] A drag starts from a Binder row on WebKitGTK with the redirect in its fixed form, checked in a real WebKitGTK page in an isolated virtual KWin.
- [ ] Keyboard focus, F2 rename and the focus ring still work, with Vitest tests.
