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

## Handoff

Branch `t3/binder-smoke-first-add-flake`, wip commit (see `git log -1`). Council round 1 used (claude haiku 6, gemini 6, both DISAPPROVE). gpt seat skipped (Copilot credits 18). Next audit is round 2. Rounds left: 4.

Done:
- `ProjectWindow.tsx`: editor `controller.focus()` after a Document opens is skipped while `input.rename` has focus (`renamingInBinder`).
- `tests/e2e/binder-mock.ts` + `binder.spec.ts`: `holdOpen`/`releaseOpen` gate on `document_open`; new test "a Document that finishes opening after a rename started leaves the rename field open".
- `tests/smoke/support.ts` `renameRow`: repeats the double-click up to 3 times (2 s, 2 s, 5 s waits).
- tsc, biome ci (5 old CSS warnings), `bun test scripts` (28) pass. No browser here (Playwright download refused/EDQUOT in /tmp; no WebKitWebDriver, tauri-driver, xvfb), so the e2e test and smoke change are UNRUN.

Open council problems (both seats):
1. blocking: root cause unproven. CI log (run 49704827245, log saved only in scratchpad; re-fetch with `gh run view 49704827245 --log-failed`) shows the editor already focused at 02:57:08.990 (`until` passed on first poll), double-click at .993, and `input[aria-label=Name]` never found for 5 s. So a late focus() after the double-click is NOT shown. Fix: state honestly that the cause is not confirmed; call the focus guard a real defect found on the same path, not the proven CI cause. Add failure diagnostics to `renameRow` (on final failure throw the page state: activeElement, row present, document.hasFocus(), editor mounted) so the next flake explains itself. Consider also checking whether a binder_changed re-render swaps the row DOM between the two clicks.
2. blocking: new e2e test unrun. Was rewritten from wall-clock delay to a deferred gate (gemini's point); still ends with a 200 ms settle. State it is unrun and why; CI runs it.
3. minor: retry masks the symptom. Keep, label as mitigation, keep diagnostics.
Declined/rebutted: minor "guard too broad" fixed (scoped to `input.rename`); minor "delay after handlers branch" rebutted (no `document_open` handler exists).

Left: add renameRow diagnostics; rewrite Answer to say cause unconfirmed with the mitigations; run council round 2; write decision report to `.plan/maps/alpha-build/assets/072-binder-smoke-spec-flaked-on-first-add-report.md`; Timing close; delete this section in the resolution commit; push, DONE. Leave the "several CI runs" box unticked.

Read first: ticket file, `apps/desktop/tests/smoke/support.ts` (renameRow, addDocument), `apps/desktop/src/ProjectWindow.tsx` (~line 170-185), `apps/desktop/tests/e2e/binder.spec.ts` (last test).
