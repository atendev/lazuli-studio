---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T10:12:48Z
---

## Question

Why did `an_outside_edit_reaches_the_window_as_one_document_changed` see two events, one with empty text, and should the app or the test change?

## What is known

- CI run 51235810166 on `a5a7988`, first attempt: the window got `DocumentChanged` with `text: ""`, then with `"after\n"`. The rerun of the same commit passed.
- The test writes with `std::fs::write`, which truncates then writes, so the watcher can read the file in between.
- Another app that saves in place could cause the same. It is not yet checked what an open editor shows or saves in that moment.

## Done when

- [x] The test no longer depends on timing, and the empty read is either ignored by the watcher or recorded as harmless with the reason.

## Answer

The test wrote in place (empty, then write), and a read queued by earlier events landed in between. Both the app and the test changed.

- The watcher holds an empty read of the open Document until the file has stayed empty for 1 s.
- A save with unsaved typing over an empty file is now a Conflict that writes nothing. Before, it merged the typed lines alone into the file, which could lose them.
- A clean editor saves nothing in that moment. The desktop test now renames the new file into place.
- Excluded: partial (non-empty) reads of chunked writers, which stay as before.

Report: [decision report](../assets/143-outside-edit-test-sees-an-empty-document-first-report.md).

Timing: wall 9m, active 8m, user 0s, wait 56s, blocked 0s | implement 6m, audit 2m (1 round) | tools 38 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 152k | cost $1.06 sonnet-5-6 + $0.22 opus-5-5
