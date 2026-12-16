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

## Answer

Yes. The `block` piece, `Piece.image` and `widget: "image"` are deleted; bullet and scene break share one `GlyphWidget`. `planDecorations` is now a `Record<string, NodeHandler>` table over a small `PlanContext` (`listDepth`, `quoteDepth`, `listLines`), in `plan.ts`, with `embed.ts`, `widgets.ts` and the CodeMirror glue in `decorations.ts` split out. The plan no longer carries the four `block lp-image` lines, so `fixtures/dialect/live-preview.json` lost them. Total lines went from 745 to 756 across four files, as the review expected ("lines stay about equal"). `embedSpec` still runs twice per embed, once in the plan and once in `imageBlocksField`; merging them was not asked. Council round 1: claude 8, gemini 9. Report: [098 report](../assets/098-live-preview-delete-the-dead-block-piece-and-split-plandecorations-report.md).

Timing: wall 5m, active 4m, user 0s, wait 1m, blocked 0s | implement 2m, audit 2m (1 round) | tools 37 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 125k | cost $1.38 sonnet-5-5 + $0.01 haiku-5-5
