# 006 core reconcile: decision report

Branch `t3/alpha-build-006-core-reconcile-3` (from the handoff commit `608ae02`). Audit: single-mode council (Claude seat only, because Gemini's weekly quota is used up and Copilot has 18 credits). No grilling subagent; this is a task ticket.

## Decisions

1. **Match a returning file by path alone (step 3).** Question: does a missing Item record whether it was a file or a Folder? Options: add a `kind` field to `missing`, or match by path alone. Choice: path alone, because `MissingItem` has no kind field and the format says "whatever its content". Made by: implementer. Audit: not disputed.
2. **Guess Folder for step 5 from the missing list.** A missing Item counts as a Folder when another missing Item names it as its parent. Options: new field in `binder.json`, or this inference. Choice: inference, so the format file stays unchanged. A childless Folder that vanishes with no text is recreated (step 7), so it never reaches `missing` anyway. Made by: implementer.
3. **A Folder "had text" when `index.json` holds a hash under its id.** The format says a Folder's text hash is used only to know it had text. Options: a flag in `binder.json`, or the index entry. Choice: the index entry, which the document module writes when it saves Folder text. Made by: implementer.
4. **Reconcile refreshes the index hash of edited files and reports them in `edited`.** Step 9 says the hash is updated "the next time it reads the file". Options: leave the stale hash (a second run would report the edit again), or refresh at reconcile. Choice: refresh, so a second run reports nothing (the idempotence property). Made by: implementer. Audit: not disputed.
5. **A Folder's same-name text file is skipped as a child unless a binder node holds that path.** Matches the format (a text file inside a Folder is not an Item). Obsidian-made or old-binder cases where the binder already lists it stay as nodes. Made by: implementer.
6. **Ties among end-appended new entries sort by case-folded name** (step 6, "name order"), with the raw name as a tie-break. Made by: implementer.
7. **Unknown keys on an Item survive going missing and returning.** Raised by the council seat in round 1 (blocking). The first code dropped a live Item's unknown keys when it joined `missing`. Choice: always carry `extra` into the `missing` entry and back out on step 3, because the format says unknown JSON keys survive every write. Fixed with a failing-first test. Made by: council seat, fixed by implementer.
8. **Test helper settles the index.** `add_doc` writes text after `item_create`, so `index.json` held the hash of empty text and a later rename looked like an edit. Choice: `add_doc` runs `reconcile()` after the write, as `document save` will in ticket 007. Not a code bug. Made by: implementer.
9. **Biome skips `fixtures/`.** The fixture's Markdown and JSON must stay byte-exact, but Biome tried to reformat them in `bun run ci`. Added `!fixtures` to `biome.json`. Made by: implementer.
10. **CLI output.** `lazuli reconcile <project>` prints one line per change (`added`, `renamed`, `returned`, `recreated`, `missing`, `edited`), or `No outside changes`; `--json` prints the `ReconcileReport`. Made by: implementer.
11. **Fixture README** now says `Chapter 2.md` was renamed to `Chapter Two.md` (a rename plus an edit, so it is a new Item and the old one goes missing). Raised by the council seat (minor), fixed.

## Evidence

- 170 tests pass in the workspace (30 reconcile integration tests, a proptest with 1500 clean cases at `PROPTEST_CASES=1500` and 64 by default, 2 CLI reconcile tests including the Done scenario with a real `mv` and `sed -i`).
- `cargo fmt`, `clippy -D warnings` and `LAZULI_BROWSER=chromium bun run ci` pass. The smoke suite is skipped on this host (no `xvfb-run`, `WebKitWebDriver`, `tauri-driver`); CI was not started, as instructed.

## Audit

Single-mode (claude, haiku seat). Gemini skipped (weekly quota used up), GPT skipped (Copilot credits 18, under the 20 floor).

- Round 1: DISAPPROVE, 7. One blocking problem (decision 7, unknown keys dropped) and one minor (decision 11, fixture README). Both fixed.
- Round 2: APPROVE, 9. No problems.
- Minor problems declined: 0.
- Skipped gates: Jev audit (parent ran it), commit question (master merges), CI steps 6 and 7 (not started, as instructed). The branch is pushed without a PR.
