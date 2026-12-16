---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797425913
claimed_at: 2026-12-16T13:03:00Z
---

## Question

Can the dead `block` piece go, and `planDecorations` become a table of one handler per node kind?

## What is known

- Findings A3, B4 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- A3: `apps/desktop/src/livePreview/decorations.ts:343-350` pushes a `kind: "block"` piece that `toRanges` (line 620) drops with an empty branch. Images are drawn by `imageBlocksField` (654-685), which calls `embedSpec` again, so the spec is computed twice. Delete the `block` kind, `Piece.image` and `widget: "image"`; merge `BulletWidget` and `SceneBreakWidget` into one glyph widget. About 40 lines saved.
- B4: `planDecorations` is about 375 lines, starting at `decorations.ts:239`. Move: a `Record<string, NodeHandler>` table with a small context object (`listDepth`, `quoteDepth`, `listLines`), and widgets and CodeMirror glue split out. Do it together with A3.
- Keep the live preview tests green; no visible change.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.
