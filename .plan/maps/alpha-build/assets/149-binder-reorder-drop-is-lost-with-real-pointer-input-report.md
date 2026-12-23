# Ticket 149 decision report

Council: APPROVE in round 1. Seats: claude (opus) 8, gemini (gemini-4-neon) 8. The gpt seat was left out by auto mode (17 Copilot credits left).

## Cause and evidence

Probe on the released v0.1.0 AppImage, virtual KWin session, real pointer input, with a capture-phase log of every drag event:

- Failing drag (Chapter 1, released at y=159 below Chapter 3): last events at y=159 were `dragenter` and `dragleave`, then `dragend`. No `drop`, order unchanged.
- Same drag released at y=153: last events `dragover`, `drop`, `dragend`. Row moved.
- Fixed release build: the failing drag and two others all got `drop` and moved once.

`verify-lazuli` binder group, same corrected harness:

| Row | v0.1.0 AppImage | fixed build |
| --- | --- | --- |
| 30 | fail (reorder) | pass |
| 31, 32, 34 | pass | pass |
| 33 | fail (ticket 148) | fail (ticket 148) |

The fixed build is a `tauri build --no-bundle` binary on the host's WebKitGTK, not an AppImage. A recut AppImage has not been tried.

Other checks: new Vitest test failed before the fix and passes after; Vitest 796 of 796 and the Binder Playwright specs pass on Chromium; tsc and Biome are clean. WebKit gates were not run locally.

## Decisions

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| Where to fix | cancel `dragenter` with the same handler; drop from `dragend` using the last target | handle `dragenter`, which is what the drag and drop contract asks for | main thread |
| Test level | Vitest contract test; Playwright mouse drag | Vitest test on `dragenter` cancellation, with harness row 30 as the real-input proof | main thread |
| Harness checks broken by the fix or wrong before it | leave; correct | corrected rows 30 and 31 and the raw-binary extract step | main thread |

## Minor problems declined

- claude: the row 30 quick-drop check now also passes if the row vanished from the tree. The disk checks still catch a lost or doubled move.
- claude: the tree container has no `dragenter` handler. Its `onTreeDragOver` only scrolls and never cancels, so it accepts no drop.
- gemini: the new test does not assert `dragenter` on the empty row. It uses the same one-line handler as the two asserted targets.

## Incident

The first harness run with the raw release binary hit the old `--appimage-extract` step, which started the app on the real desktop (`wayland-1`) until the 300 s timeout ended it. The app rewrote `~/.local/share/studio.lazuli.app/state.json` on exit. Nothing else there changed. The step is now guarded.
