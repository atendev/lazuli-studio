# 098 decision report

Branch `t3/live-preview-dead-block-split-plandecorations`. Council: round 1, claude 8, gemini 9, gpt skipped (Copilot credits 18).

## Decisions

1. **Delete the `block` piece, `Piece.image` and `widget: "image"`.** Options: delete, or keep and have `imageBlocksField` read it. Chose delete (the ticket's A3): `toRanges` already dropped it, and `imageBlocksField` computes its own spec. Made by the implementer. Audit: approved.
2. **Embed handler keeps the hide or show of the source line and nothing else.** The image itself stays in `imageBlocksField`, so `embedSpec` still runs twice per embed (once for the source line, once for the widget). The ticket named deleting the piece, not merging the two passes; merging would change a state field into a view-plugin concern. Left as is.
3. **One `GlyphWidget(cls, glyph)` for bullet and scene break.** `Piece.widget` stays `"bullet" | "scene"` so the plan strings and the tests that read them do not change. Implementer.
4. **File split.** `plan.ts` (Piece, handler table, `planDecorations`), `embed.ts` (`embedSpec` and its helpers), `widgets.ts` (glyph and image widgets), `decorations.ts` (CodeMirror glue: `toRanges`, `buildDecorations`, the image field, the plugin, the kept hint). `testing.ts` and `search.test.ts` import `planDecorations` from `./plan`. `KEPT` is no longer exported (nothing else read it). Implementer.
5. **Handler table is a `Record<string, NodeHandler>` over a `PlanContext`** holding `out`, `doc`, `sel`, `links`, `listLines`, `listDepth`, `quoteDepth`, `lineTouched`, `eachLine`, `hideMark`. The list-line pass moved to `planListLines`. A node with no entry is walked with no decoration, as before. Implementer.
6. **Fixture file edited.** `fixtures/dialect/live-preview.json` lost the four `block lp-image image ...` plan lines, since the piece is gone. No other row changed.
7. **Local gate run.** WebKit is not installed on this machine, so Vitest ran on Chromium through `LAZULI_BROWSER=chromium`: 600 tests, one timing test (`wordCount.test.ts`, 10k-word edit budget) failed once and passed on rerun alone; it does not touch this code. tsc clean; Biome shows only the ten CSS specificity warnings that were there before. The Playwright e2e and cargo gates were not run locally; the master runs CI on the merged batch.

## Line counts (re-checked)

`decorations.ts` was 745 lines. Now `decorations.ts` 148, `plan.ts` 468, `embed.ts` 68, `widgets.ts` 72, total 756. The `block` piece and its fields saved about 25 lines; the table form and file headers cost them back. `planDecorations` itself is now about 60 lines, and the longest handler (`kept`) is about 45.

## Minor problems declined

- Claude seat: the line count of `planDecorations` was not re-measured. Answered above in the counts.
- Claude seat: it did not open the fixture file or tests. Declined: the gate run in item 7 covers them.
