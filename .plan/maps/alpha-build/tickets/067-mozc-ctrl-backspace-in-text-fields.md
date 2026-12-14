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

Branch `t3/mozc-ctrl-backspace-text-fields`, the `wip:` commit that adds this section. Context tag: the brief's `wfm-` tag. Audit rounds used: 0. Stopped at implement: 5-hour usage limit (85%).

Done:
- Real Mozc on a virtual KWin (release build, before the fix): New project name, Binder rename, Find and Replace all show `日本語日本語`. Location is read-only, not tried.
- Fix: `imeUndoInFields()` in `apps/desktop/src/imeUndo.ts` (document capture listeners, `setRangeText` in `compositionupdate`), installed in `App.tsx`. The editor keeps `imeUndo()`.
- `imeUndoFields.test.tsx` (one test per field) and `imeUndo.test.ts` pass on Chromium (13); name test seen failing first. `tsc` and Biome pass.
- 059 harness takes `SOCKET=wl-067`, `START=1`, `dclick:`.

Left, in order:
1. Rebuild (`bun run tauri build --no-bundle`), rerun the four fields with the harness: word once, painted, and still once after Enter (Create button path, rename saved). Also `keyup Control` then plain typing, and IME off Ctrl+Backspace in one field. Record results here and in an assets event log.
2. Consider a row in `docs/release-checklist.md` next to 7a.
3. Full browser tests, council audit, report, PR.

Harness clicks (1600x1000): New project `399,354`; Chapter 1 `325,183`; rename `dclick:325,211`; Find/Replace: click Chapter 1, `ctrl+f` / `ctrl+h`; then `type:nihongo space enter`, `ctrl+backspace`. Wait `sleep:4` first.

Read: `imeUndo.ts`, `imeUndoFields.test.tsx`, `assets/059-ime-harness/`.
