---
type: task
blocked_by: []
assets: []
---

## Question

Enter at the end of a line inserts two line breaks on Linux, and does nothing in an empty Document. Found by CI's WebKit run of `formatting.spec.ts` (run 48961845284).

## What is known

- Reproduced in real WebKitGTK with key events. The middle and the start of a line are correct.
- `a9b4bd3` left Enter to the browser so spellcheck underlines survive. It had not run in CI before.

## Done when

- [ ] Enter at the end of a line adds one line break, checked by the user in the AppImage, with the underlines on the line above still there.
- [ ] CI's WebKit run passes.
