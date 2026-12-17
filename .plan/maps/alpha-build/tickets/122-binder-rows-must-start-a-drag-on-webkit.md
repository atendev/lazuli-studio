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

- [x] A drag starts from a Binder row on WebKitGTK with the redirect in its fixed form, checked in a real WebKitGTK page in an isolated virtual KWin.
- [x] Keyboard focus, F2 rename and the focus ring still work, with Vitest tests.

## Answer

Yes. Rows no longer take focus: `tabIndex={-1}` is gone from the section and item rows (`BinderRows.tsx`) and the tree's `onFocus` redirect is deleted (`Binder.tsx`). Focus stays on the tree, which already drives rows through `aria-activedescendant`, so a press never moves focus mid-gesture. Checked in real WebKitGTK (isolated virtual KWin, 118 harness, real Binder, no `#nofocus`): `dragstart` fired 2 of 2 runs, up from 0 of 4. Keyboard focus, F2 rename and the inset ring are unchanged (66 Binder Vitest tests pass, one new for the press-keeps-focus-on-tree behaviour). Biome's `useFocusableInteractive` is suppressed on both row kinds with the reason. Not checked: the built Tauri app, macOS, Windows. See the [report](../assets/122-binder-rows-must-start-a-drag-on-webkit-report.md).

Timing: wall 4m, active 4m, user 0s, wait 0s, blocked 0s | setup 4m | tools 25 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 89k | cost $0.83 sonnet-5-5
