---
type: task
blocked_by: []
assets: []
---

## Question

Why does a double-click sometimes not start a rename in the Binder, and how is it fixed?

## What is known

- Surfaced by [073](./073-confirm-the-rename-field-flake-from-ci.md): the retry in `renameRow` still fires, once in 164 CI runs (run 49723930871).
- The smoke helper now logs the active element and every `click`, `dblclick` and `dragstart`.
- Pick this up only if the retry line shows again with the new event log.

## Done when

- [ ] The event log names the cause and it is fixed with a test.
