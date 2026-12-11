---
type: task
blocked_by: ["020"]
assets: []
claimed_by: wfm-alpha-build-master-1796956780
claimed_at: 2026-12-11T03:22:48Z
---

## Question

Give the formatting shortcuts an in-app home: a Help menu entry or a panel that lists them. v0.1.0's Help menu has only About, so this needs a design before it is built.

## Decisions used

- [UI formatting commands](./020-ui-formatting-commands.md): the shortcut table lives in `docs/formatting-shortcuts.md`, and a test keeps it equal to the commands. Formatting is keyboard-only in v0.1.0 (no toolbar, no Format menu).

## Tests

- The listed shortcuts come from the same table the commands test uses, so the list cannot drift.

## Done when

- [x] The shortcuts are reachable inside the app, built from a design chosen in auto mode (not user-reviewed).

## Notes

Surfaced by ticket 020. Not a v0.1.0 blocker unless the user wants it in the release; the scope table does not list a shortcut help.

Timing: wall 8m, active 8m, user 0s, wait 0s, blocked 0s | implement 6m, audit 1m (2 rounds) | tools 48 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 146k | cost $1.71 sonnet-5-5 + $0.01 haiku-5-5

## Answer

Help > Keyboard Shortcuts opens a small window (route `/shortcuts`, 420 by 540) that lists the formatting shortcuts as key caps in Inline, Blocks and Lists groups. The rows are built from `FORMAT_COMMANDS` and `LIST_KEYS`, the tables the editor binds, so the list cannot drift (a `group` field was added to each command). Keys show as Ctrl, Alt and Shift off macOS and as ⌘ ⌥ ⇧ on macOS. Escape closes the window through a capability scoped to it. The menu table in `docs/v010-scope.md` and the Rust menu test now include the item, and the screen row in `docs/needed-screens.md` is done.

Excluded: a panel inside the editor window (covers the text, needs a Project), a Format menu (the scope keeps formatting keyboard-only), and a Help accelerator (could clash with formatting keys). The design was made in auto mode and judged by the council, so the user has not reviewed it (`assets/046-screens-mock.html`). Report: `assets/046-ui-shortcut-help-report.md`.

Decisions line: [UI shortcut help](./tickets/046-ui-shortcut-help.md) — Help > Keyboard Shortcuts opens a window built from the editor's own key tables, with the design chosen in auto mode (not user-reviewed).
