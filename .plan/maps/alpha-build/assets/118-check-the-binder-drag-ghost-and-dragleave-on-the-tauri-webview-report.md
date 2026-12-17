# Decision report: Check the Binder drag ghost and dragleave on the Tauri webview (118)

Branch `t3/binder-drag-ghost-dragleave-check-2`, cut from the handoff commit `fec8c45`. Attempt 2, continued from a handoff. No source code changed; only `.plan/` files.

## Gates used

- Repo rules: `.plan/README.md` ticket flow. Runner's council audit for the gate.
- Council ran in `single-mode` (Claude seat, haiku) from the start: Gemini and GPT seats are out of quota.
- Auto mode: no user gates. Commit gate answered by the master's brief (commit every time, never merge).
- Deslop skipped: the diff holds no code, only the ticket, assets and text copies of the harness.
- CI skipped per the brief (GitHub CI billing error). WebKit, Playwright and the smoke suite do not run on this host; no local gates needed with no source change.

## Decisions

1. **Scope of the evidence.** Question: what do the drag runs show, given that no drag starts on the unmodified Binder on WebKitGTK? Options: claim the ghost answer for the Binder as shipped, or scope it to the harness with the focus redirect off (`#nofocus`). Choice: scope it, with a bold line at the top of the Answer. Made by: implementer (attempt 1), asked for by the master. Audit: approved.
2. **Provenance paragraph.** Question: keep the older paragraph that repeats the scope line? Choice: trim it to what `#nofocus` is and what the results stand for. Made by: main thread (handoff item 1). Audit: approved.
3. **Ghost measurement.** Question: are the darkest-pixel numbers measuring the right rows? Round 1 found the shipped script was the first attempt's, with boxes on the wrong rows for the live captures. Options: drop the table, or re-measure. Choice: a new script (`118-png-darkest-live.py.txt`) with boxes placed from a per-row profile, run on both captures; the old script is labelled first-attempt only. Capture 1 measures source 135, dimmed control 142, ghost 26, plain control 31. Capture 2's ghost sits on black log text, so it is marked "not measured" and read by eye. Made by: council seat raised it; main thread fixed it. Audit: round 2 APPROVE.
4. **Done-when wording.** Choice: the ghost item now reads "one measured against a dimmed control, one by eye". Made by: main thread. Audit: approved.
5. **Null-relatedTarget dragleave.** Answer stays partial: never seen mid-drag over the Binder; carried by the surfaced re-run ticket and the human check. Made by: implementer (attempt 1). Audit: approved.
6. **Drag-start defect.** On WebKitGTK the tree's `onFocus` redirect (`Binder.tsx:425-427`) stops a drag from starting (0 of 4 baseline, 5 of 5 with the redirect blocked). Choice: surface a fix ticket, change no code here. Made by: implementer (attempt 1). Audit: approved.

## Audit

- Attempt 1: five rounds, ended at APPROVE 7 (gate needs 8).
- Attempt 2, round 1: DISAPPROVE 6. One blocking (wrong measurement boxes), two minor (no reproducible source for the reference columns; capture 2 unchecked). All three fixed.
- Attempt 2, round 2: APPROVE 8. Two minor problems, both declined:
  - Capture 2 is read by eye, so the "two captures" item rests partly on weak evidence. Declined: the Done-when line and the table already say so.
  - The source row (135) is a little darker than the 0.5 control (142). Declined: the claim is that the row reads as dimmed against a solid ghost (26), not that it matches the control exactly.

## Surfaced tickets

- Binder rows must start a drag on WebKit: stop the focus redirect cancelling it | task | none
- Re-run the Binder drag ghost and null-leave check once drags start on WebKit | task | blocked by the fix ticket above
- Check Tauri `dragDropEnabled` against in-page drag and drop on Windows | research | none
