# Editor feel prototype: decision report

Ticket: 002 Editor feel prototype. Branch `t3/editor-feel-prototype-resume` (from `t3/editor-feel-prototype` at 7f97acf).
Prototype code and raw results: `assets/002-editor-prototype/` (CM6 `src/cm.ts`, TipTap `src/tt.ts`, Tauri 2 shell `src-tauri/`, samples `sample/`, results `results/`).

## Decisions

| # | Question | Options | Choice | Made by |
|---|---|---|---|---|
| D1 | Which editor engine? | CodeMirror 6 live preview; TipTap WYSIWYG (ProseMirror) | **CodeMirror 6 live preview** | User, after trying both |
| D2 | How much Markdown syntax shows, and when? | Always visible; hidden always; hidden until the cursor touches the element | **Hidden until the cursor touches the element** (live preview): inline marks per element, line-level marks (heading, quote, rule) per line. Frontmatter collapses to a "Properties" pill. | User |
| D3 | What does a save do to unchanged lines? | Normalise (TipTap serialiser); keep source text (CM6) | **Nothing: the document is the source text, so unchanged lines stay byte-identical.** | Follows from D1; measured |
| D4 | Which two engines to prototype? | CM6 + TipTap; add Milkdown | CM6 + TipTap. Milkdown skipped: ticket 001 found it reformats on save like TipTap (same ProseMirror serialiser family). | Main thread, from ticket 001 |
| D5 | Prototype inside Tauri on Linux, or a plain browser? | Tauri/WebKitGTK; plain Chromium | Both: Tauri 2 on WebKitGTK 2.54.2 on a headless virtual compositor for measurements and screenshots, plus a localhost page where the user tried the editors in their own browser | Implementer; user rule: no windows on the real desktop |
| D6 | Surface IME preedit and spellcheck as follow-up tickets rather than block this one | Block until verified; surface | Surface (cannot be checked headless) | Implementer |
| D7 | Is the performance table a deciding input? | Yes; no | No. Typing and scroll tie; CM6 mounts faster. | Main thread |

## Evidence

### Fidelity (unedited and lightly edited save)

Sample: `sample/fidelity.md`, a synthetic Obsidian-style file (frontmatter, `__bold__`, `*` bullets, 4-space nesting, `1)` lists, callout `[!note]`, `***` rule, table, wikilink, `==highlight==`, `%%comment%%`, footnote). It is NOT a real vault file; ticket 011 covers real Obsidian.

- CM6: unedited save byte-identical. Light edit (insert a word, bold a word) changes only the edited line. (`results/fidelity-cm-*.md`)
- TipTap (`@tiptap/markdown` 3.35.2, `@tiptap/extension-table` TableKit, frontmatter split off by us) unedited save changes: `__x__` to `**x**`, `*` bullets to `-`, 4-space nesting to 2, `1)` to `1.`, `[!note]` to `\[!note\]`, two blank lines plus `***` to a single `---`, and the table is re-padded and gets blank lines around it; appends a trailing newline. It needed custom tokenizers for `==`, `%%`, `[[ ]]`, `[^1]` and footnote definitions. (`results/fidelity-tt-*.md`; stable across 3 runs.)
- Correction from audit round 1: the first run showed the table DROPPED. That was our omission (no table extension loaded), not the engine. With TableKit loaded the table survives but is reformatted. All other changes are inherent to the serialiser.

### 10k-word chapter in Tauri (3 runs, `results/bench-run*.json`)

Software-rendered virtual kwin, WebKitGTK 2.54.2. GPU not tested. Rerun after audit round 1 (the first run compared a warm CM against a cold TipTap).

| Metric | CM6 | TipTap |
|---|---|---|
| Cold mount 10k words (fresh instance, 5 runs x 3 sessions) | 27-31 ms | 53-77 ms (first mount of each session 161-173 ms) |
| Sync keystroke, mid-document (median) | 4 ms | 2-4 ms |
| Frame-bound typing latency, mid-document (median) | 32-33 ms (~2 frames) | 32 ms (~2 frames) |
| Scroll p95 frame | 18 ms | 17-18 ms |
| DOM nodes after mount | 40 (viewport only) | 352 |

Reading: typing and scrolling are a tie, bounded by the 60 Hz frame. CM6 mounts about 2x faster and keeps far fewer DOM nodes. Neither is a deciding factor; fidelity and the user's pick are.

### Reveal rule as built (`src/cm.ts`)

- Inline marks (`**`, `*`, `~~`, `` ` ``, `==`, `%%`, wikilink brackets and link URLs, footnote refs) hide until the cursor is inside or touching that element.
- Line-level marks (heading `#`, quote `>`, horizontal rule) reveal when the cursor is anywhere on that line.
- Frontmatter collapses to a "Properties" pill.

### Platform facts (WebKitGTK under Tauri)

- wry 0.58.2 still calls `set_enable_preedit(false)` (`webkitgtk/mod.rs`). The prototype re-enables it at runtime with `LAZULI_PREEDIT=1` through `InputMethodContextExt`. It compiles; no IME driver exists headless, so it is untested.
- WebKitGTK spellcheck is off by default in Tauri. The prototype turns it on (`set_spell_checking_enabled(true)`, `["en_US"]`). This machine has no enchant dictionaries (hunspell data and enchant plugins absent), so no underline could be seen. Programmatic edits do not trigger WebKit spellcheck anyway.
- Headless kwin has no keyboard injection (no wtype or ydotool; xdotool is X11 only).

## Audit

Council (claude haiku, gemini-4-neon, gpt-6.1-sol), three rounds. Final: APPROVE, claude 8, gemini 8, gpt 9.

- Round 1: all three DISAPPROVE (claude 6, gemini 6, gpt 6). Real defects found and fixed: mount benchmark compared a warm CM against a cold TipTap (now cold mount per fresh instance, rerun x3); "TipTap drops the table" was our missing table extension (TableKit added, fidelity rerun, finding corrected); typing latency inserted at different positions (now mid-chapter for both). Report and Answer were not yet written (written). Checklist gaps for IME/spellcheck and the synthetic Obsidian file were rebutted as unfixable headless and recorded as NOT MET and PARTLY MET.
- Round 2: gpt APPROVE 9, gemini APPROVE 8, claude DISAPPROVE 7 (kept IME/spellcheck as blocking). Fixed: Answer said the user tried the editors in a Tauri window (they used a localhost page in their own browser), cold-mount figures, Done-when boxes ticked honestly.
- Round 3: claude APPROVE 8, gemini APPROVE 8, gpt APPROVE 9. Last minors fixed: first-mount range 161-173 ms in both files; Done-when item 1 now names the gaps.

Declined minor problems (1): `main.ts:68,83` reads `(ed() as any).view?.state`, which is undefined for TipTap, so it is passed position 0. TipTap's `typeAt` ignores the position and inserts at the selection set by `placeMiddle()`, so the measured point is mid-chapter for both engines. The numbers are correct; the code is indirect.

## Done-when status (honest)

1. CM6 and TipTap editors on the same chapter: met. Prototype gaps, not decisions: CM6 does not render lists, tables, embeds or multi-line `%%` blocks; TipTap footnote definition label is missing.
2. Inside a Tauri window on Linux: scrolling and 10k-word load met (software-rendered). IME and spellcheck NOT verified on real input. Surfaced as a ticket.
3. User tried each and picked: met (D1, D2).
4. Save diff, unedited and lightly edited, per editor: partly met. Done on a synthetic Obsidian-style file, not a real vault file; the real-file diff is left to ticket 011.
5. Decision records engine, syntax reveal rule, save behaviour: met (D1 to D3).

## Surfaced tickets

- Verify IME preedit and spellcheck dictionaries in a real session (fcitx5, enchant/hunspell packaging for Linux builds). Research/prototype, needs a real desktop session.
- Live-preview scope for CM6: which constructs render in v0.1.0 (lists, tables, embeds, multi-line `%%`). Depends on the Markdown dialect ticket.
