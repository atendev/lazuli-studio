---
type: prototype
blocked_by: ["001"]
assets: []
claimed_by: wayfinder-master-1796824780
claimed_at: 2026-12-09T13:59:49Z
---

## Question

What should writing in Lazuli feel like, and which editor engine delivers it? The user wants writing "as seamless as possible", with backend cost no object. Build throwaway editors for the top candidates from the research on the same sample chapter, try them together, and pick.

## Done when

- [ ] At least a CodeMirror 6 live-preview editor and a TipTap WYSIWYG editor (the two directions the research leaves open), both on the same sample chapter. Two or more throwaway editors run on the same sample chapter (typing, bold and italic, headings, a footnote, a comment, a wikilink, frontmatter hidden).
- [ ] The editors run inside a Tauri window on Linux (WebKitGTK), and IME, spellcheck and scrolling on a 10k-word chapter are checked there.
- [ ] The user has tried each and picked one.
- [ ] A save of an unedited and a lightly edited Obsidian file is diffed for each editor.
- [ ] The decision records the engine, how much syntax shows and when, and what a save does to unchanged lines.

## Handoff

Branch `t3/editor-feel-prototype`. Last audit round: 0 (no council run yet). SHA: see `git log -1` (wip commit).

Done:
- Prototype in `.plan/maps/alpha-planning/assets/002-editor-prototype/` (CM6 live preview `src/cm.ts`, TipTap `src/tt.ts`, Tauri 2 shell `src-tauri`, samples `sample/`, raw results `results/`). Build: `bun install && bun run build && cd src-tauri && cargo build --release`. Run headless: `kwin_wayland --virtual --socket wl-lazuli` then `WAYLAND_DISPLAY=wl-lazuli DISPLAY= GDK_BACKEND=wayland LAZULI_BENCH=1|LAZULI_SHOTS=1 LAZULI_OUT=<dir> src-tauri/target/release/lazuli-editor-prototype`. USER RULE: never open a window on the user's desktop; never run spectacle.
- Localhost demo on 127.0.0.1:4173 (python http.server over dist), kwin virtual compositor may still be running; kill both at end.
- User tried both and picked: **CodeMirror 6 live preview**; syntax: **hide until cursor touches the element** (frontmatter collapses to a "Properties" pill). The user did not report IME results.

Findings to put in the report/Answer:
- Fidelity (`results/fidelity-*`): CM unedited save byte-identical; light edit changes only the edited line. TipTap (`@tiptap/markdown` 3.35.2, frontmatter split off by us) unedited save changes: `__x__`->`**x**`, `*`->`-` bullets, 4-space nesting->2, `1)`->`1.`, `[!note]`->`\[!note\]`, `***`->`---`, DROPS the table, appends trailing newline. Needed custom tokenizers for ==, %%, [[ ]], [^1], footnote defs.
- Bench (3 runs, `results/bench-run*.json`, software-rendered virtual kwin, WebKitGTK 2.54.2, UA Version/60.5): mount 10k words CM 33-50 ms vs TT 111-150 ms; sync keystroke mid-doc CM 3-4 ms vs TT 2-3 ms; frame-bound latency both 2 frames (~32 ms); scroll p95 17-18 ms both; DOM nodes CM 70 (viewport) vs TT 352. One CM 1.3 s outlier in an early run, not reproduced. GPU not tested.
- Tauri/WebKitGTK platform facts: wry 0.58.2 `set_enable_preedit(false)` still in `webkitgtk/mod.rs` (preedit off); `LAZULI_PREEDIT=1` re-enables at runtime via `InputMethodContextExt` (compiles; untested, no IME driver headless). WebKitGTK spellcheck is OFF by default in Tauri (`is_spell_checking_enabled` false); prototype enables it with `set_spell_checking_enabled(true)` + `["en_US"]`; this machine has NO enchant dictionaries (hunspell data absent, enchant plugins aspell/hspell/nuspell/voikko missing) so underlines could not be verified. Programmatic edits don't trigger WebKit spellcheck anyway. Surface a ticket: package/spellcheck dictionaries + IME preedit verification (needs a real session with fcitx5).
- Prototype gaps (not decisions): CM lists/tables/embeds/block comments `%%` multi-line not rendered; TT footnote def label missing.
- Screens/IME: no real keyboard injection in headless kwin (no wtype/ydotool; xdotool X11 only).

Left, in order: (1) run council-audit on the ticket's Done-when + diff (rounds up to 5; round 1 next); note the unchecked items honestly: IME and spellcheck unverified on real input; Obsidian-file diff done on a synthetic Obsidian-style file, not a real vault file (ticket Obsidian behaviour check 011 covers real Obsidian). (2) Write decision report to `.plan/maps/alpha-planning/assets/002-editor-feel-prototype-report.md` (no unslop, no user question; commit). (3) Add `## Answer` to this ticket, delete this Handoff section, run Timing close (`python3 -I ~/.claude/skills/wayfinder-runner/wf-time.py close --slug alpha-planning --ticket 002 --name 'Editor feel prototype' --ticket-file .plan/maps/alpha-planning/tickets/002-editor-feel-prototype.md`), commit, push (no force), open PR vs `wayfinder/alpha-planning-master` if repo uses PRs and link it. (4) Return DONE report in the master's format. Do NOT edit map.md.

Read first: this ticket, `assets/002-editor-prototype/src/cm.ts`, `results/`.
