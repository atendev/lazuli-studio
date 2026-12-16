# 077 Architecture review (candidates, plain text)

Advice only. Vocabulary: codebase-design. 076 = thermo review (a8fa88d). No interfaces proposed. Visual version: 077-architecture-review.html.

## 1. One rulebook for what an Item is and which edits are legal [Strong]
- Category: ports & adapters (Tauri IPC, one adapter)
- 076 overlap: Partial: 076 A1 adds a document_ext helper in names.rs for the .md rule (core side only). This card is the TS copy and the missing query across the seam
- Files: crates/lazuli-core/src/names.rs:20-144; crates/lazuli-core/src/binder.rs:86-100, 544; apps/desktop/src-tauri/src/dto.rs:97-115; apps/desktop/src/binderModel.ts:24-159; apps/desktop/src/names.ts:1-29
- Problem: The core only offers mutate-and-fail, so binderModel.ts and names.ts re-implement its rules. The copies have drifted: TS skips the control-character check (names.rs:49) and the reserved Folder text, compares with toLowerCase where core uses fold (NFC plus case fold), and trims differently (binderModel.ts:108 trims a name before checking; names.rs:56-58 rejects a trailing space; names.rs:73 trims device-name stems, names.ts:19-20 does not). Nothing tests that they agree: fixtures/ holds shared cases for dialect, links, word-count and obsidian-renamed, none for names, and names.test.ts and binderModel.test.ts use none.
- Solution: Move the rules behind the core's interface so the UI queries instead of cloning.
- Wins: locality: rules change in one place; leverage: one rulebook, every caller; drift test becomes unnecessary; delete the duplicated TS rule functions

## 2. Make persisted Project state one module [Strong]
- Category: local-substitutable (tempdir files)
- 076 overlap: Adjacent to 076 B1 (snapshot/commit clone cost) and 076 A2 (watch.rs:316-385, reconcile under the Project lock); the three-file ownership and ordering is new
- Files: project.rs:257-345; binder.rs:925-951; reconcile.rs:94-125; watch.rs:520-545; document.rs:529-542
- Problem: Each file's lifecycle is written separately in four modules. reconcile_with carries its own copy of commit. Callers must know: binder write before index write, index_reload before reconcile, recover_journal before reconcile at open. Rollback-on-write-failure branches are hard to reach in tests.
- Solution: Give the three persisted files one module that owns load, write, reload and rollback, so ordering stops leaking to callers.
- Wins: locality: ordering rules in one place; leverage: watch, reconcile, binder and save share one commit; failure injection at one seam; Project stops being a data struct

## 3. Give the Document's save state one owner (front end) [Worth exploring]
- Category: in-process
- 076 overlap: Overlaps 076 B7, B8 and B10 in pieces; the ownership seam is beyond them
- Files: editorController.ts:87-175, 389-540; outsideChange.ts:84-121; saveFailure.ts:4-47
- Problem: One concept is split over three modules. Two collaborators call back into the controller through closure bags and the controller reads their fields. Ordering bugs (publish before or after a state flip, a microtask settle) are reachable only through the full controller.
- Solution: Fold the collaborators' state into one module behind the controller's interface.
- Wins: locality: save-state bugs in one module; the closure seam disappears; illegal states unrepresentable; tests cross one interface

## 4. Window lifecycle in Shell becomes one module [Worth exploring]
- Category: ports & adapters (WindowHost, Outbox: two adapters, real seam)
- 076 overlap: 076 B2 covers only the item-command half of shell.rs
- Files: shell.rs:88-133, 163-186, 498-684; lib.rs (host event wiring); tests/shell.rs
- Problem: Close, quit and flush form one state machine held as four flags plus a token map. Order constraints leak: exit_requested before free_windows; project_close re-enters window_closed through Destroyed and relies on early return.
- Solution: Concentrate the lifecycle in one module behind the existing WindowHost seam.
- Wins: locality: close/quit races in one place; races testable through the real two-adapter seam; Shell shrinks toward 076's target

## 5. One module for wikilink knowledge in the editor [Worth exploring]
- Category: in-process (+ injected adapters for image URLs)
- 076 overlap: Touches decorations.ts lines that 076 A3 and B4 also edit (dead block piece, planDecorations split); the links module itself is new
- Files: livePreview/projectLinks.ts:12-129; livePreview/decorations.ts:327-710; livePreview/windowLinks.ts:7-22; livePreview/linkIndex.ts; formatting/links.ts:89-113; ProjectWindow.tsx:155-160
- Problem: Link resolution, click handling and staleness redraw span five modules and a push chain (setTree, listener, microtask, dispatch, rebuild). windowLinks.ts is a 22-line shallow module (deletion test: concentrates nothing).
- Solution: Deepen ProjectLinks so wiring, target parsing and tree walks live inside it.
- Wins: locality: link rules together; no post-construction wiring; missing-link restyle testable via one interface

## 6. Shortcut ownership across menu, editor and formatting [Worth exploring]
- Category: in-process
- 076 overlap: 076 B5 covers only the MenuBar dispatch effect
- Files: menuModel.ts:1-68; MenuBar.tsx:344-351; editorController.ts (Mod-s keymap); formatting/index.ts:44-122; shortcutHelp.ts; nativeEditing.ts:57-70
- Problem: Which handler wins for Ctrl+S or Ctrl+Z depends on focus and four owners. The help window omits menu accelerators.
- Solution: Put key routing and precedence behind one module.
- Wins: locality: precedence in one place; help lists every shortcut; clash rule enforced by construction

## 7. Rename journal and binder share a temp-file naming rule [Worth exploring]
- Category: local-substitutable
- 076 overlap: Narrow. 076 B1 (rewrite helper owning journal and rollback order), A4 (debug crash hook) and B11 (RewriteOp enum, begin_rewrite reads) cover the rest of journal.rs; only the temp-naming leak is new. Fold into B1 if chosen
- Files: journal.rs:30 (TEMP_PREFIX), 274-295 (rename_happened); binder.rs:1035-1058 (case-only rename)
- Problem: Crash recovery in journal.rs knows a naming detail of binder.rs's case-only rename, so changing one silently breaks the other. Nothing tests the two together without the debug crash hook (076 A4).
- Solution: Keep the temp naming in one module.
- Wins: locality: naming rule in one place; recovery and rename change together

## 8. Menu state getter mutates the recents list [Worth exploring]
- Category: in-process
- 076 overlap: none
- Files: shell.rs:949-1002; menu.rs:310-352; native_menu.rs:95
- Problem: If another window opens a Project between the page's menu read and the click, open_recent:N can open a different Project than the writer saw. No test covers the race.
- Solution: Make the recents list come from one source and stop the getter from writing.
- Wins: locality: one source of recents; stale-index race removed

## 9. Formatting parses lines twice: regex and Lezer grammar [Speculative]
- Category: in-process
- 076 overlap: none
- Files: formatting/core.ts:50-115; livePreview/grammar.ts; formatting/lists.ts, blocks.ts
- Problem: A block line is classified by a regex in formatting and by the tree in decorations. Disagreement is unverified; it may be a deliberate perf choice.
- Solution: Check with a parity fixture before any deepening.
- Wins: locality: one block rule set; drift caught by tests

## 10. Bindings called directly with per-site error policy [Speculative]
- Category: ports & adapters (Tauri IPC)
- 076 overlap: Adjacent to 076 B9 and D1
- Files: App.tsx:87; ProjectWindow.tsx (18 call sites); MenuBar.tsx:142-177; focusMode.ts:40,81; restoreState.ts; menuActions.ts
- Problem: Swallowed errors are unobservable in tests, and menu action routing is split in two places.
- Solution: Give shell calls one adapter with one error policy, and route menu actions from one place.
- Wins: locality: error policy once; leverage: one fake, many tests; menu routing in one module

## 11. Open-Document state parked on Project; Event restated in host.rs [Speculative]
- Category: in-process
- 076 overlap: Adjacent to 076 B3 (dto mirror)
- Files: project.rs:199-212; document.rs:190-543; watch.rs:435-470; host.rs:22-120
- Problem: Mostly location: moving Document state relocates no complexity, and host.rs restates the core Event as about 12 structs (see 076 B3 for the DTO half). Leverage only if candidate 2 splits Project anyway.
- Solution: Revisit after the persisted-state module exists; check the Event restatement with 076 B3.
- Wins: locality: smaller Project; one Event vocabulary

## Top recommendation
Candidate 1 (one rulebook for Item kind, title and edit legality): confirmed drift, no shared fixture, only the core .md helper overlaps 076 A1. Next: candidate 2 after 076 B1.