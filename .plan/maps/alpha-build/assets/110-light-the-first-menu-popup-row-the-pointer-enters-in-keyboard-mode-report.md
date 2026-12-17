# 110 First popup row lights in keyboard mode: decision report

Council: single-mode (Claude haiku seat). The Gemini seat hit its quota in round 1 and GPT was out; the master told the runner to use single-mode. Rounds: 1 claude 8 (approve), 2 claude 6 (blocking, rebutted), 3 claude 8 (approve). Round 1 was run on a two-seat council and Gemini failed.

## Decisions

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| How the entered row lights | re-fire hover from `onMouseMove` on rows; call a hover from the window `onMove` after `takeOver` | `useMenuShortcuts.onMove` calls `hoverAt(target)` after `takeOver`; `MenuBar.hoverAt` maps `data-k` to `hoverRow(i, entry, true)` or `hoverSubRow(j)` | implementer |
| Parked pointer | light on any mouseenter in kbd mode; only on a real move | only on a real `mousemove` (keyboard behaviour and the "parked pointer" test stay) | implementer |
| First mousemove ever | keep ignoring it; count it as a move | counts as moved, since a parked pointer fires no mousemove | implementer |
| Submenu grace | keep 150 ms; skip on takeover | skipped (`!takingOver`), so the row lights at once (claude minor, fixed) | council, implementer |

## Council problems

Fixed: grace delay on takeover with a submenu open (round 1 minor, test added).
Rebutted (round 2, blocking): "hoverRow(..., true) is a no-op while kbd is true". `takeOver`'s updater is queued before `hoverAt`, so the `!n.kbd` updater runs after kbd is cleared. Round 3 verified it and approved.
Declined (minor): the first mousemove at identical coordinates would end keyboard mode (browsers do not fire mousemove for a parked pointer).

## Verification

Four Vitest tests in `MenuBar.behaviour.test.tsx` (first row, first move ever, no move leaves the keyboard row, submenu open without grace); each fails without its fix. tsc, biome (8 known warnings) and Vitest (687 tests) pass; `findPanel` scroll test flaked once and passed on rerun. WebKit, Playwright and smoke were not run.
