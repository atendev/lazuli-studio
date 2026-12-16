---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1797385425
claimed_at: 2026-12-16T03:35:40Z
---

## Question

Why did `binder.spec.ts` fail once on CI, and can it be made steady?

## What is known

- CI run 49704827245 (batch 1, run 1797385425) failed all six cases after "add a Folder and two Documents": `input[aria-label="Name"]` did not appear within 5 s after adding a Document (`renameRow`, `support.ts:98`). Every other smoke spec passed.
- The batch changed no app code (only `App.test.tsx` and plan files). The same commit passed on rerun (run 49706153762), and the run before the batch (49565709531) passed.
- Likely a timing race between the "+" menu add and the inline rename field, or the in-app menu from ticket 062. Not confirmed.

## Done when

- [ ] The cause is found and fixed with a test, or the spec waits on the right signal, and several CI runs in a row pass it.
