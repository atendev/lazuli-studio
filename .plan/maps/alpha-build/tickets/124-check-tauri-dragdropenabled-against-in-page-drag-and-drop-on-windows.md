---
type: research
blocked_by: []
assets: ["118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T09:07Z
---

## Question

Does Tauri's `dragDropEnabled` (unset in `src-tauri`, so the default `true`) block in-page HTML5 drag and drop in the Binder on Windows?

## What is known

- Surfaced by [118](./118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview.md). That it blocks in-page drag on Windows is from memory and unverified. Check the Tauri 2 docs for the exact version in use.

## Done when

- [ ] The answer says whether the Binder drag works on Windows as built, and names the config change if not.
