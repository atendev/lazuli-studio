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

- [ ] The test no longer depends on timing, and the empty read is either ignored by the watcher or recorded as harmless with the reason.
