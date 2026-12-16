# 074 design: round corners, window edge and inputs — decision report

Status: design proposal, approved by the council in round 2. The user still has to approve it before any app change.
Preview: /home/aten/.t3/worktrees/lazuli-studio/t3-af7b479f-0ba12cce93388772/design-system/preview/index.html (self-contained; rebuild with `python3 design-system/preview/build.py` after a tokens.css change). It was shown in the thread as two inline frames, light then dark.
Gate: wayfinder-runner auto mode as a wayfinder-master child. The commit gate was skipped on the master's instruction (commit every time). No CI run and no PR: the repo merges branches directly.

## Decisions

| # | Question | Options | Choice | By |
|---|---|---|---|---|
| 1 | How to stage the change without touching the app | edit `:root` values now; scope under a proposal attribute | Scope every new value under `[data-proposal="074"]` in `tokens.css`. The app never sets the attribute, so nothing ships until the app ticket moves the values into `:root` and deletes the block | main thread |
| 2 | Corner radii | keep 4/6/10; 6/8/12; 8/10/14 | `--lz-radius-sm/md/lg` 6/8/12px, plus `--lz-radius-window` 12px. A visible step up that still reads as a desktop tool | main thread |
| 3 | Window edge when not maximised | keep the 1px `--lz-border-strong` frame; no edge; inset hairline | 12px corners and `--lz-window-edge`, an inset hairline drawn on a layer above the page. Light: 1px of 18% ink. Dark: 1px of 60% black plus a 6% white inner line. Gone when maximised or full screen | main thread |
| 4 | Input anatomy | per-field styles as built; one anatomy | One anatomy for text fields and selects: `box-sizing: border-box`, 32px including the border, 10px side padding, 8px radius, 1px `--lz-input-border`, label 6px above, 16px between fields | main thread |
| 5 | Focus style | 2px offset outline (v0.1.0); accent border plus halo | Accent border plus a 3px `--lz-focus-halo` ring, no outline, switched on at once. The offset outline drew a second box and read as the "thick blue frame" in the user's note | main thread |
| 6 | Hover, read-only, disabled, error | — | Hover darkens the border (fine pointers only). Read-only gets a tinted fill and keeps primary text. Disabled is 45% opacity. Error is a danger border, a danger halo on focus, and a 12px message with an alert icon | main thread |
| 7 | Buttons beside fields | 28px buttons; 32px in forms | Form and dialog buttons are 32px with 0 14px padding. The secondary fill is `--lz-bg-hover` and its hover is `--lz-bg-active` | main thread; hover fix from gemini round 1 |
| 8 | Contrast | — | Every new pair checked with the WCAG formula in both themes: non-text ≥ 3.04, text ≥ 5.21 (table in `components.md`) | main thread |
| 9 | Fonts in the preview | — | The preview says it draws the `system-ui` fallback (Noto Sans on this machine, per `fc-match system-ui`) and swaps the note if Inter is installed | main thread; claude round 1 |

The v0.1.0 bug behind the uneven fields is `.inp { flex: 1 }` inside a column `.fld`, which collapses Name and Template to about 20px. The app ticket removes it.

## Audit

Council in auto mode with two seats. GPT was skipped because Copilot had 18 credits, at or under the limit of 20.

- Round 1: claude APPROVE 8, gemini DISAPPROVE 7. Fixed: inputs were content-box (34px and overflowing), now border-box; the 074 secondary button's rest fill matched its hover fill, so hover is now `--lz-bg-active`; the danger contrast row split into border on the input fill (6.57/7.00) and message text on the raised dialog (6.57/6.35); "Template border all but vanishes" now names `--lz-border-default` at 1.36/1.35. Rebutted: the Noto Sans claim (`fc-match system-ui`); gemini's dark selector missing `data-proposal` on `<html>` (the selector never ships, see decision 1).
- Round 2: claude APPROVE 8, gemini APPROVE 9, gpt skipped. Verdict APPROVE.

Minor problems declined (3):
- claude r1: the dark proposal values repeat in the media-query block and the `[data-theme="dark"]` block. Declined because it mirrors the file's own dark-theme pattern.
- gemini r1: the dark proposal selectors miss `data-proposal` on `<html>`. Declined because the app ticket deletes the scoped block.
- claude r2: the general Button hover line ("the others get `--lz-bg-hover`") does not name the 074 exception. Declined because the 074 line above states the exception, and the app ticket rewrites both lines when it moves the values.

## For the next tickets

- App ticket, only after the user approves: move the 074 values into the `:root` light and dark blocks, delete the `[data-proposal]` block, remove `.inp { flex: 1 }`, and apply the window edge, radii and input anatomy in `apps/`.
- Next design ticket: `tokens.css` names `Inter` and `Literata` in `--lz-font-ui` and `--lz-font-manuscript`, but no font file ships, so every machine without them installed sees the system fallback. Decide whether to bundle the fonts or name the fallback.
