---
type: task
blocked_by: []
assets: ["131-check-where-focus-lands-after-delete-on-a-binder-trash-row-report.md"]
claimed_by: wfm-alpha-build-master-1797990566
---

## Question

Do the Binder's arrow keys keep focus on the tree when the selection reaches a Document, and if not, how should they?

## What is known

- Surfaced by [131](./131-check-where-focus-lands-after-delete-on-a-binder-trash-row.md): arrow keys lose focus to the editor when they reach a Document. 131 fixed only Documents in the Trash, which no longer take focus.
- The Binder keeps focus on the tree through `aria-activedescendant` (122, 083).

## Done when

- [x] Arrowing through the Binder across several Documents stays in the tree, with a Vitest test, and a way to move into the editor still works.

## Answer

No. Selecting a Document by a Binder key moved focus into the editor, so the next arrow went into the text. Now keys that select a Document (arrows, Home, End, typeahead) leave focus on the tree. Enter on a Document row outside the Trash moves focus to the editor, and a plain click on a row still does, including a click on the row a key already opened. A right-click, a double-click rename and Trash rows keep the focus where it was. The user chose Enter as the way in; Tab does not reach the editor. Excluded: a global Binder/editor shortcut, and making Tab reach the editor. Report: [report](../assets/141-binder-arrow-keys-lose-focus-to-the-editor-on-a-document-report.md).

Timing: wall 41m, active 10m, user 0s, wait 30m, blocked 0s | implement 3m, audit 38m (3 rounds) | tools 73 (18 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 122k | cost $1.68 sonnet-5-5 + $0.74 opus-5-5
