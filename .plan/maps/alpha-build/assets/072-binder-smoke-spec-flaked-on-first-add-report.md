# Ticket 072: binder smoke spec flaked on first add. Decision report

Outcome: cause NOT confirmed. Defect fixed on the same path, retry added as a mitigation, diagnostics added. The "several CI runs in a row" box is unticked; no CI was started (master runs it). Audit: round 3 APPROVE, claude 8, gemini 9, gpt skipped (Copilot credits 18). Round 1 (earlier thread): DISAPPROVE, claude 6, gemini 6. Round 2 (this thread): claude DISAPPROVE 6, gemini APPROVE 8.

## Decisions

1. Is the CI failure's cause known?
   - Options: claim the late editor focus as cause; say unconfirmed.
   - Choice: unconfirmed (main thread, after round 1 and round 2 council). The CI log (run 49704827245) shows the editor focused at 02:57:08.990 and the double-click at .993. The only code that focuses the editor after an add is `controller.focus()` at the end of the `show` effect (ProjectWindow.tsx). It had run once already. A vanished field needs a second focus call after the double-click (e.g. the effect re-running when a tree change flips `selectedKind`; `afterShow`, `restoredFailed`, `controller` are stable). The log shows none.
   - Verdict: claude's blocking "guard does not explain CI" was answered by stating this in the Answer; its round 3 reply dropped it.

2. Skip the editor's post-open `focus()` while the rename field holds the focus.
   - Options: guard on `input.rename` focus; guard on any input; delay the focus; do nothing.
   - Choice: guard on `input.rename` only (main thread). Real defect: a late open answer blurs the field, which commits and closes it. Covers any second focus call, so it also covers the unproven scenario above. `input.rename` confirmed at Binder.tsx:354.
   - A round 1 minor ("guard too broad") fixed by scoping to `input.rename`.

3. e2e test for the guard.
   - Options: wall-clock delay in the mock; a deferred gate (`holdOpen`/`releaseOpen`).
   - Choice: gate (implementer, after gemini round 1). UNRUN: no browser can be installed here (Playwright download fails; no WebKitWebDriver, tauri-driver or Xvfb). CI runs it. The test was not shown to fail on the old code.

4. Smoke `renameRow` retry.
   - Options: no retry; retry the double-click up to 3 times; fixed sleep.
   - Choice: retry (2 s, 2 s, 5 s waits), labelled a mitigation. No fixed sleep.

5. Diagnostics in `renameRow`.
   - Choice: page state (active element, `document.hasFocus()`, editor mounted, rename field count, visible rows) is logged with `console.warn` on attempts 1 and 2 and thrown on attempt 3. Added after round 1 and extended after gemini's round 2 minors (wrong-title check removed; silent retries now logged).

6. Ticket Answer.
   - Rewritten to state cause unconfirmed, the three changes by role (defect, mitigation, diagnostics), what was not run and why, and the unticked CI box.

## Minor problems declined
- gemini r2: 200 ms settle in the e2e test (binder.spec.ts:168). No observable signal exists: the mock has no `document_open` handler and the open answer's effects are React state updates. The wait follows an explicit gate release and two animation frames.
- claude r3: attempt 1 waits 2 s then re-double-clicks without checking a late field. A second double-click on an open field's row is idempotent (`startRename` sets the same state). Unverified here.
- claude r3: evidence gap, it did not read ProjectWindow.tsx. Not a defect; the Answer labels the test unrun.

## Checks run here
`tsc --noEmit` pass, `biome ci` pass (5 old CSS warnings), `bun test scripts` 28 pass (earlier thread). e2e, smoke and browser tests: not run (no browser).

## For the master
Run CI on the merged batch several times. If the field fails again, the failure message and the earlier `console.warn` lines name the page state.
