---
type: task
blocked_by: []
---

## Question

Why do the drag specs in `tests/e2e/binder.spec.ts` fail now and then on WebKit, with the Item still where it was?

## What is known

- "add, rename, reorder, trash and put back a Document" and "a Document dropped on the Trash is trashed, never moved" each failed once in 7 runs in the CI container, while the machine was busy. CI has not shown it yet, because few runs have reached this gate since the drag code changed.

## Done when

- [x] A test shows the lost drop every time, without load.
- [x] The two specs pass 25 times each under load.

## Answer

An app bug, there since the Binder was written. `onDragOver` kept the drop target in React state, and `onDrop` read it from the last render. React draws those updates a moment later, so a drop right after the last pointer move used the target before it, or none. A writer who lets go quickly on a busy machine could lose the drop or land it one row off. `onDrop` now reads the target from a ref that `onDragOver` sets at once, as `dragId` already did.

The unit test helper waited 20 ms before each drop, which hid this. A quick drag without the wait failed every time before the fix.
