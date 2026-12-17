---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T07:37Z
---

## Question

Does a rename that ends with Escape still commit on blur in the real Tauri webview (finding F16)?

## What is known

- Finding F16 in [UI audit findings](../assets/075-ui-audit-findings.md) was unconfirmed live. [081](./081-binder-rename-escape-vs-blur-no-layout-jump-keep-field-open-on-error.md) fixed it with a `cancelled` ref inside `RenameField`, so blur never commits an Escape.
- React drops a blur fired during unmount, so Chromium (Vitest) cannot show the bug either way. The new Playwright test for blur with an error has not run on this host.

## Done when

- [ ] The built app (or a WebKit run) shows Escape cancelling the rename with no commit, and a blur on a bad name keeping the field open.
- [ ] Any difference found is fixed or becomes a ticket.
