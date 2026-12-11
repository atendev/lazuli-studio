# Report: 037 built-app Binder walkthrough

Branch `t3/built-app-binder-walkthrough`. One new file: `apps/desktop/tests/smoke/binder.spec.ts`. No edits to `support.ts`, `scripts/smoke.ts`, `wdio.conf.ts`, `project.spec.ts` or `window.spec.ts`. Repo gate used: wayfinder-runner (the repo has no workflow.md rule for the ticket loop). Jev audit skipped as the master instructed. CI skipped as the master instructed; the master runs it on the merged batch.

## What the spec does

One Project ("Binder Novel"), one app session, seven `it` blocks. After every step it waits until the Binder rows, the files under `Manuscript/`, `Research/` and `Trash/`, and `binder.json` list the same Items, then asserts the three are equal.

1. New Project, all three sections empty.
2. Add a Folder (`Part 1`) and two Documents; type text into one.
3. Rename `Chapter 2` to `Chapter Two`; file renamed, text intact.
4. Drag `Chapter Two` into `Part 1`; file moves under `Part 1/`.
5. Move to Trash from the row's context menu; file in `Trash/`.
6. Put Back; file returns to `Part 1/`, Trash empty.
7. Trash `Chapter 1`, Empty Trash; Trash empty, `Chapter Two` untouched.

## Decisions

| # | Question | Options | Choice | By |
|---|---|---|---|---|
| 1 | Where does the walkthrough live? | Extend `project.spec.ts`; new spec file; release checklist only | New `binder.spec.ts`. The wdio spec glob `./tests/smoke/*.spec.ts` picks it up with no config edit, and two sibling tickets edit the other smoke files. | master brief, implementer |
| 2 | How to drag in WebKitGTK? | WebDriver pointer actions; synthetic HTML5 drag events in the page; call `item_move` over IPC | Synthetic `dragstart`, `dragover`, `drop`, `dragend` events fired in the page. The Binder's own handlers run (`Binder.tsx` onDragStart/onDragOver/onDrop), so the real drop target and the real `item_move` call are exercised. The Binder never reads `dataTransfer`, so none is needed. Pointer actions would probably not fire drag events, and I could not test that here. | implementer |
| 3 | How to open row menus? | WebDriver right click; synthetic `contextmenu` event then a real click on the menu item | Synthetic `contextmenu`, real click on the item. Does not depend on how WebKitWebDriver reports button 2. | implementer |
| 4 | How to Empty Trash, given the native confirmation? | Click the menu item; call `trash_empty` over IPC | `trash_empty` over IPC. The menu item opens a blocking OS dialog that WebDriver cannot answer and would hang the app. Rust tests cover the confirmation and its wording (tickets 013, 016). Everything after the confirmation, including the move to the system trash, is real. | implementer |
| 5 | How to type text? | `browser.keys`; `typeIntoEditor` | `typeIntoEditor`, per the ticket 028 CI lesson (doubled letters dropped). | master brief |
| 6 | What to compare after each step? | Disk only; Binder only; Binder, disk and `binder.json` | All three, in path form (`Part 1/Chapter Two`). Folders are opened first because a closed Folder draws no children. | implementer |
| 7 | Name of the new Folder row | "Untitled" (as for Documents); "Untitled Folder" | "Untitled Folder", from `FOLDER_UNTITLED` in `crates/lazuli-core/src/binder.rs:21`. The mock Playwright binder uses "New Folder", which hid the difference until the core was read. | implementer |

## Evidence

- `bunx tsc --noEmit` and `bunx biome check apps/desktop/tests/smoke` pass.
- The in-page scripts (drag events, `contextmenu`, the tree-reading script that opens Folders) ran in Chromium against the mocked Binder in a throwaway Playwright test, since deleted. It saw one `item_move` into the Folder (`index 0`), `["Part 1","Part 1/Chapter 2"]` from the reader, and `item_trash` from the menu.
- The same sequence ran through the real core with the `lazuli` CLI and gave the disk layout the spec asserts: `Manuscript/Part 1/Chapter Two.md` after the move, `Trash/Chapter Two.md` after trashing, back in `Part 1/` after put-back, `Emptied 1` and `Trash/` empty after Empty Trash. The system trash was pointed at a scratch folder with `XDG_DATA_HOME` for that run.
- Not run: the spec itself (no WebKitWebDriver, tauri-driver or Xvfb here). Its first real run is CI's Linux job.

## Risks for the first CI run

- Empty Trash calls `SystemTrash` (freedesktop trash). On a runner whose Project folder is on another mount, the `trash` crate falls back to a per-volume trash folder; if that fails, step 7 fails with the core's Io error, which is a real finding about the built app.
- A local run of the spec on a desktop sends one test file to the real system trash.
- The synthetic `DragEvent` constructor and the `.chev` clicks were proven on Chromium only.

## Audit

Council auto mode: Gemini weekly quota used up, Copilot credits 18 (at or under 20), so a single seat (claude, haiku). Round 1: APPROVE, score 8. Four minor problems, none blocking, all declined with a reason:

1. `inBinderFile` reads `binder.json` without a wait. Declined: the core writes `binder.json` and the file move before it emits `binder_changed`, and every check runs after the Binder and the disk already agree.
2. Empty Trash is covered at command level only. Declined: it is disclosed above and in the spec comment, and the confirmation is covered by Rust tests.
3. `DragEvent` has no `dataTransfer`. Declined: `Binder.tsx` onDragStart sets a ref and never reads `dataTransfer`, and the Chromium run passed.
4. Helpers in `support.ts` were not read by the seat. Declined: they are unchanged and used the same way by `project.spec.ts`, which passed in CI for ticket 028.
