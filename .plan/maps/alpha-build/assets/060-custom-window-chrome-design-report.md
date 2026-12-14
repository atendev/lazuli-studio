# 060 Custom window chrome design: decision report

Prototype ticket in auto mode. The user picked the layout from light and dark boards. A sonnet grilling subagent settled the rest before the boards were drawn. Boards: `060-screens-mock.html`, published privately at https://claude.ai/artifact/3Te3v2pU3kFdDwbKMnkLvm. Measurements: `060-window-chrome-notes.md` and `060-window-probe/`.

## Decisions

| # | Question | Options | Choice | Made by | Audit |
|---|---|---|---|---|---|
| 1 | Keep or drop the native chrome | keep; draw our own | Draw our own | User, 2026-12-13 | Approved |
| 2 | Layout | A one row; B two rows; C one row with a menu button | A: 38px, menus left, name centred, controls right | User, 2026-12-13 (recommended) | Approved |
| 3 | Which windows | Project and start; also About and Keyboard Shortcuts | All four. About and Keyboard Shortcuts have title and close only, and Escape closes both | Grilling subagent | Approved |
| 4 | File and folder pickers | native; in-app | Native | Grilling subagent | Approved |
| 5 | Empty Trash confirmation | native; in-app `Modal` | In-app. Names the Project and the item count, focus on Cancel | Grilling subagent | Approved |
| 6 | Edge of the window | square with a 1px border; transparent window with shadow and round corners | Square, 1px `--lz-border-strong`, gone when maximised or full screen. The transparent window is untested | Grilling subagent | Approved |
| 7 | Control order | fixed; follow the desktop | Minimise, maximise, close, on the right, everywhere but macOS | Grilling subagent | Approved |
| 8 | Right-click on the bar | nothing; own window menu | Nothing | Grilling subagent | Approved |
| 9 | Menu keyboard use | none; Alt, F10, letters and arrows | Alt or F10, Alt+F/E/V/H, arrows, Home, End, Enter, Escape, with ARIA menu roles | Grilling subagent | Approved. Left in a submenu added after round 1 |
| 10 | Focus mode | hide the bar; keep it | Hide the whole bar. Alt and F10 do nothing, and focus returns to the editor on leaving | Grilling subagent | Approved |
| 11 | Other platforms | same everywhere; macOS native | macOS keeps its title bar and menu bar. Windows gets the Linux bar later | Grilling subagent | Approved |
| 12 | Unfocused window | no change; dim | Dim to `--lz-text-tertiary` | Grilling subagent | Approved |
| 13 | Long Project names | wrap; ellipsis | Ellipsis, with the full name in the tooltip and the OS window title | Grilling subagent | Approved |
| 14 | Smallest Project and start window | none; 480x320 | 480x320. At 480px a 59-character name, the menus and the controls fit | Main thread | Approved |
| 15 | Bar with a dialog open | scrim over everything; scrim below the bar | Below the bar. The window still moves and closes, the menus are dimmed | Main thread | Approved |
| 16 | How 061 and 062 land | either alone; same release | Title bar first, then menus, as the tickets were already split. Both ship in the same release, because the native menu bar sits above the new bar until 062 lands | Main thread | Approved |

## Not seen by the user

The user saw decisions 3 to 13 listed beside the boards and raised no objection. These came after the pick and they have not seen them:

- the 480x320 minimum (14)
- the scrim below the bar and the dimmed menus (15)
- the Empty Trash dialog board (5)

## Not tested

GNOME, a real X11 session, fractional scaling, transparent windows, macOS and Windows. The measurements are from KWin 6.8.2, on Wayland and Xwayland, at scale 1.

## Audit

Council in auto mode, two seats. gpt was skipped in both rounds (Copilot credits 18 <= 20).

- Round 1: claude DISAPPROVE 7 (three minor), gemini APPROVE 8 (six minor). All nine were fixed.
- Round 2: claude APPROVE 8 (one minor), gemini APPROVE 9 (none).

Declined, one: claude said the ADR's "the recommended option" was not confirmed by planning ticket 007. The source is row 10 of `.plan/maps/alpha-planning/assets/007-v010-feature-scope-report.md`, which reads "user (recommended)" and gives no other reason. The seat read only the ticket file.

COUNCIL APPROVE | round 2 auto (two-seat) | claude 8 | gemini 9 | gpt skipped

## Gates skipped

- Commit question and CI (steps 5 to 7), by the master's brief. The master runs CI on the merged batch.
- No code changed, so no tests were run.
