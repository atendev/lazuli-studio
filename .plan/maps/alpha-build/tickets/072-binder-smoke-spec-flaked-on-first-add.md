---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797385425
claimed_at: 2026-12-16T03:35:40Z
---

## Question

Why did `binder.spec.ts` fail once on CI, and can it be made steady?

## What is known

- CI run 49704827245 (batch 1, run 1797385425) failed all six cases after "add a Folder and two Documents": `input[aria-label="Name"]` did not appear within 5 s after adding a Document (`renameRow`, `support.ts:98`). Every other smoke spec passed.
- The batch changed no app code (only `App.test.tsx` and plan files). The same commit passed on rerun (run 49706153762), and the run before the batch (49565709531) passed.
- Likely a timing race between the "+" menu add and the inline rename field, or the in-app menu from ticket 062. Not confirmed.

## Done when

- [ ] The cause is found and fixed with a test, or the spec waits on the right signal, and several CI runs in a row pass it.

## Answer

The cause of the CI failure is not confirmed. The `Done when` box stays open: only CI can show several runs in a row pass, and no CI run was started here.

What is established:
- The CI log (run 49704827245) shows the editor focused at 02:57:08.990, the double-click at .993, and `input[aria-label="Name"]` absent for 5 s. The only code that focuses the editor after a Document is added is the `controller.focus()` at the end of the `show` effect in `ProjectWindow.tsx`, so that focus had already run once at .990. The field vanishing needs a second focus call after the double-click (for example the effect running again when a tree change flips `selectedKind`), and the log does not show one. So the focus guard below is a defect found on the same path, not the proven cause.
- The batch changed no app code, and the same commit passed on rerun.

What changed, as mitigations and a real defect fix:
- Defect: after a Document opens, `ProjectWindow.tsx` called `controller.focus()` even when the Binder rename field held the focus, which blurs the field and commits and closes it. The call is now skipped while `input.rename` has the focus. A new e2e test ("a Document that finishes opening after a rename started leaves the rename field open") holds `document_open` on a gate (`holdOpen`/`releaseOpen` in `binder-mock.ts`) and checks the field stays open.
- Mitigation: smoke `renameRow` repeats the double-click up to three times (2 s, 2 s, 5 s waits). This hides a missed double-click; it does not explain one.
- Diagnostics: each time the field has not appeared, `renameRow` logs (attempts 1 and 2) or throws (attempt 3) with the active element, `document.hasFocus()`, whether the editor is mounted, the rename field count and the rows on screen. The next CI flake names its own cause.

Not run: no browser can be installed in this environment (the Playwright download fails; no WebKitWebDriver, tauri-driver or Xvfb). The new e2e test, the smoke change and the diagnostics are untested here. `tsc`, `biome ci` and `bun test scripts` pass; CI runs the rest.

Excluded: a fixed sleep in the smoke spec (waits on the field, never on time); changing the menu from ticket 062 (nothing points at it).

Left for the master: run CI on the merged batch several times; if the field flakes again, the failure message names the page state.

Timing: wall 10m, active 8m, user 0s, wait 2m, blocked 0s | implement 5m, audit 4m (1 round), handoff 37s | tools 60 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 160k | cost $2.12 sonnet-5-5 + $0.01 haiku-5-5
