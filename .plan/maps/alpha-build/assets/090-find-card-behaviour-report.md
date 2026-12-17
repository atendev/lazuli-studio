# 090 Find card behaviour: decision report

Audit: approve in round 2, claude seat 8, gemini seat 8, gpt seat skipped (Copilot credits 18 <= 20). Round 1: claude 6, gemini 7 (both disapprove).

| Finding | Decision | Made by |
| --- | --- | --- |
| F08 | Controls `--lz-control-md` (28px), padding `--lz-find-pad`, inset `--lz-find-offset`, gaps `--lz-space-2`. No motion (F79). Card width 340 -> 384px to keep the input usable beside the 14ch count. | implementer; width after gemini minor |
| F39 | Count: `tabular-nums`, right aligned, fixed `--lz-find-count-width` with ellipsis. Token changed 12ch -> 14ch because "Replaced 1,300" and "1000+ matches" overflowed 12ch (claude blocking). | implementer, claude seat |
| F40 | Count is `aria-hidden`; a visually hidden `role=status` region follows it after 300 ms, at once on step, Replace and Replace all. | implementer |
| F41 | Replace row and chevron snap (components.md rule). Row indent derived: control + gap. | implementer |
| F42 | Buttons use the `--lz-focus-ring` outline with width/offset tokens; the field keeps accent border plus `--lz-focus-halo` (danger halo when bad and focused, gemini minor). | implementer |
| F43 | Confirmed by reading only. `EditorView.scrollMargins` keeps a stepped-to match below the card; the top-padding lift stays only for documents that cannot scroll. Test fails when the margin is removed. The lift does not animate (motion rule: opacity and transform only). | implementer |
| F44 | `--lz-highlight-search-current` fill on the current match, accent outline kept. | implementer |
| F45 | Previous, Next, Replace and All are disabled with no match; focus returns to the find field if the focused button disables. Replace all shows "Replaced N" in the count slot for 3 s (cleared by typing, Replace, Match case, edits). A capped count carries a tooltip saying Replace all changes every match. | implementer |

Tokens moved from `[data-proposal="078"]` to `:root` and the dark blocks: focus ring width/offset, the five `--lz-find-*` tokens, `--lz-highlight-search-current`, `--lz-text-disabled`, `--lz-bg-disabled` (gemini blocking: they were still undefined at runtime).

Declined minors: disabled step buttons stay unfilled ghost buttons (colour only); `clearance()` keeps `|| 0` because a missing token should not throw in a UI measure; the token-existence test is not extended to the halo tokens.

Not run on this host: WebKit, Playwright, smoke suite. Light and dark are checked through computed-style tests on Chromium, not by screenshot. Gates run: fmt, tsc, biome (8 known warnings, ticket 106), 618 Chromium vitest tests, contrast.
