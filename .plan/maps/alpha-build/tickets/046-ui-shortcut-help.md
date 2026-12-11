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

- [ ] The shortcuts are reachable inside the app, built from an approved design.

## Notes

Surfaced by ticket 020. Not a v0.1.0 blocker unless the user wants it in the release; the scope table does not list a shortcut help.
