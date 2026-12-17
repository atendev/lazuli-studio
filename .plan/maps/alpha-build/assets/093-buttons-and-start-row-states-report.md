# 093 decision report

Council: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1 DISAPPROVE 6, round 2 APPROVE 8. Two minor problems declined.

- Move only groups 3 and 7 values into `:root`: `--lz-danger-hover` (light, dark block, dark media block) and `--lz-scale-press` (0.97; 1 under reduced motion). Chosen by implementer, per the 078 rule. The rest of the `[data-proposal="078"]` block stays.
- Danger button stays outlined (the app's style); hover recolours text and border to `--lz-danger-hover`. Preview showed a filled danger button; the contrast doc speaks of the label, so the outlined form was kept. Implementer.
- Disabled: `--lz-bg-disabled` fill, `--lz-text-disabled` label, transparent border, no hover, no press, no opacity. `.btn[disabled]` follows the variant rules, so it wins at equal specificity. The `.45` opacity rule is gone. `--lz-opacity-dim` stays for menus.
- Press: `.btn:active:not([disabled])` scales by `--lz-scale-press`; `transition: transform` over `--lz-duration-fast` with `--lz-ease-out`, no `transition: all`.
- Start row: dropped `.rlist li:first-child .rrow`; hover fill stays; focus-visible uses an inset 2px outline. Rows are buttons, so Enter already opens the focused row.
- Contrast gate: round 1 flagged that the disabled pair was never checked as rendered. `scripts/contrast.ts` now composites translucent `bg-hover` (= `--lz-bg-disabled`) over raised, canvas and sidebar and checks `--lz-text-disabled` on it at a 4.3 floor (WCAG 1.4.3 exempts inactive controls, so 4.3 is a project floor, not a WCAG number); also `danger-hover` on page and raised at 4.5. 88 pairs pass.
- Declined minor: the 4.3 floor is a judgement (stated here); the dark disabled check in the browser test reads the label only, the fill arithmetic is in the script.
- Light and dark: checked by computed styles in Vitest (chromium) in both themes; no screenshot on a virtual display was taken.
- Not run on this host: WebKit, Playwright, smoke. CI skipped (billing). Gates run: tsc, biome (9 pre-existing warnings, none in these files), contrast, bun test scripts, full vitest (714 + 5 new pass). No Rust gates (no Rust changed).
