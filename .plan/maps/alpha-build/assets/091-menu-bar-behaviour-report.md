# 091 Menu bar behaviour: decision report

Branch `t3/menu-bar-behaviour-091` (from `t3/menu-bar-behaviour` at 1187304). Council: two seats (Claude haiku, Gemini 4 Neon); the GPT seat was out of quota. Two rounds. Round 1: claude 8, gemini 6 (4 blocking). Round 2: claude 8, gemini 8.

## Decisions

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| One highlight (F32) | keep CSS `:hover` and `:focus`; drive from `nav` | `data-active` set from `nav.item`; no bare `:hover` in `.menu.app`; pointer hover goes through `useMenuPointer` | implementer |
| Submenu crossing (F30) | safe triangle; close delay | 150ms grace before a crossed sibling row takes over; submenu `onMouseEnter` cancels it | implementer |
| Disabled rows (F31) | hover rule override; data-active guard | no fill or pointer cursor from the pointer; keyboard focus still lights them; kbd uses `--lz-text-disabled` | implementer |
| Armed top item (F33) | ring only; own fill | `data-armed` with `--lz-bg-active` | implementer |
| First-open flash (F34) | await in `open()`; render only once loaded | popup renders only when `loaded`; state refreshes on mount, window focus, project (window title) change, each open and after each command resolves | implementer, council fixes |
| Type-ahead (F35) | mnemonics; first-letter type-ahead | first-letter type-ahead (`typeAheadIndex`) | implementer |
| Row sizing (F36) | follow `--lz-row-height`; own token | `--lz-menu-row-height` literal 28px, SVG chevron in tertiary, tabular kbd | implementer |
| Edges (F37) | CSS only; measure | popup `max-height` and scroll; submenu fixed-position and placed by `placeSubmenu` (flip, clamp) | implementer |
| Dim (F38) | animate popup; dim only | popup stays instant; `.menubar[data-dim]` fades with `--lz-duration-fast` | implementer |

## Council problems

Fixed: stale state after a command (refresh now after `menuInvoke` resolves); no refresh on project change (new `project` prop, the window title); focus effect ignored `loaded`; `close` referenced a later binding (hook moved up); two mis-named or unfocused tests.

Rebutted (gemini, blocking, round 1): hover frozen after keyboard use. `useMenuShortcuts.ts` `takeOver` clears `kbd` on a real mousemove and mousedown. Gemini dropped it in round 2. Known edge: the first row entered from outside the menu while in keyboard mode is not lit until the next row.

Declined (minor): disabled kbd contrast (`contrast.ts` passes 78 pairs); `--lz-menu-row-height` no longer follows proposal 078 (documented, `data-proposal` is never set); extra `loaded` dependency (biome does not flag it); `close` closing over `pointer` (`cancelGrace` is ref-backed and stable).

## Verification

F37's left flip is unit-tested only: the View popup sits at x~86, so a browser test cannot trigger it. The context menu (F14, F76) is untouched. WebKit, Playwright and the smoke suite do not run on this host. Light and dark checked by screenshot on a virtual display.
