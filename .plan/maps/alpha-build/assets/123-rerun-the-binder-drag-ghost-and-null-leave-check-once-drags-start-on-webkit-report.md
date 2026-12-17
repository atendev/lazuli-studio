# Decision report: Rerun the Binder drag ghost and null-leave check (123)

Branch `t3/binder-drag-ghost-webkit-recheck`. No source code changed; `.plan/` ticket and assets only. The harness build (118's `main.tsx` in a throwaway vite folder under `apps/desktop`) was removed; the task scripts and logs are in assets.

## Gates used
- Repo rules: `.plan/README.md` ticket flow. Runner's council audit for the gate, in `single-mode` (Claude seat, haiku): Gemini and GPT are out of quota.
- Deslop skipped: no code in the diff. CI skipped per the brief (billing error). No local code gates needed with no source change. WebKit through Playwright and the smoke suite do not run on this host; the MiniBrowser harness does.

## Decisions
1. **Harness vs real Binder.** Question: reuse 118's harness. Choice: same page, loaded without `#nofocus`, so the check is on the unmodified Binder (rows have no tabindex, no onFocus redirect after 122). Made by: main thread.
2. **Ghost capture.** First capture (spectacle after a 0.5s sleep) landed after the drag had ended, so no ghost was in frame. Choice: start spectacle in the background and keep jiggling the pointer, giving four mid-drag captures; three measured with the 118 boxes, one (Charlie) not measured. Made by: main thread.
3. **Null leave.** Choice: rerun the R and L passes from 118 and save the filtered event log. Result: no mid-drag null leave; null leaves only beside `dragend`, with the line already off. This half is NOT shown, said so in the Answer (audit round 1 caught an earlier "steady" claim). No ticket surfaced: the limit is the X11 drag session, not the Binder.
4. **No fix ticket.** Neither ghost nor drop line failed. Made by: main thread.

## Audit
Round 1: DISAPPROVE 5 (three blocking: overclaimed null-leave, dragstart count, unshipped raw log; all fixed). Round 2: APPROVE 8. Four minor, fixed cheaply (drop disclosure, paths, count wording, human-check wording). Declined: 0.
