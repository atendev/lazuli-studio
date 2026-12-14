---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797217461
claimed_at: 2026-12-14T03:53:58Z
---

## Question

Ctrl+Backspace right after a Mozc commit probably still doubles the word in the Name, find and rename fields. Check, and fix if it does.

## What is known

- [Mozc Ctrl+Backspace doubles text](059-mozc-ctrl-backspace-doubles-text.md) fixed the editor only (`apps/desktop/src/imeUndo.ts`, installed in `editorController.ts`).
- The same WebKitGTK cause should apply to plain inputs, for example `apps/desktop/src/NewProjectDialog.tsx`. This is inferred from the code; nobody has run it.

## Done when

- [ ] Each text field is checked with real Mozc on a virtual display, and the result is recorded.
- [ ] Any field that doubles the word shows it once, with a test.

## Handoff

Branch `t3/mozc-ctrl-backspace-text-fields-067b`, work at `f435dae`. Context tag: the brief's `wfm-` tag.

Council: **APPROVE** at round 3, rounds used 3. claude 8 (round 2), gemini 9 (round 3), gpt skipped (Copilot credits 18 <= 20, auto two-seat). Do not audit again unless code changes.

Done: all four fields show the word once with real Mozc on `wl-067` (`assets/067-mozc-event-log.md`). `tsc`, Biome, Vitest 538/538 pass; Playwright 46/46 passed before `imeFields.spec.ts` was added, and its 2 tests pass. Release checklist row 7b. Audit fixes: added that Playwright spec, recorded the red run with the fix off, quoted `$ARG` in the harness.

Left, in order:
1. Decision report `assets/067-mozc-ctrl-backspace-in-text-fields-report.md` (no unslop). Include: declined minor (claude): `fakekey.py` accepts any `wl-0*` socket, not one exact name; the real session is `wayland-N` and each ticket needs its own socket. `bun install` rewrites `bun.lock` (desktop version 0.0.0 to 0.1.0); reverted as out of scope, worth surfacing.
2. Tick Done when, write the resolution here, run the Timing close, delete this section, commit `[skip ci]`.
3. Push, open a PR against `wayfinder/alpha-build-master`, link it, return DONE. No CI.

Read: this ticket and the event log.
