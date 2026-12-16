---
type: research
blocked_by: []
assets: ["user-note-about-window-border.png", "user-note-new-project-inputs.png"]
claimed_by: wfm-alpha-build-master-1797395493
claimed_at: 2026-12-16T05:44:09Z
---

## Question

What is wrong or rough across the whole of Lazuli's interface, found with the UI skills, and which changes belong in the design system first?

## What is known

- The user asked for "a large UI audit" using the UI skills added recently, and wants UI changes made in the design system first and shown to them for approval before app work.
- Skills linked in `./.claude/skills`: `make-interfaces-feel-better`, `emil-design-eng`, `break-ui`, `interrupt-ui`, `fix-layout-shift`, `improve-animations`, `find-animation-opportunities`, `animation-performance`, `remove-animations`, `choreograph`, `gestures`. Skip `apple-design`, `mobile-native` and the manual-only ones. This is a Linux desktop app on Tauri.
- Known notes to include: square corners, the light window border when not full screen, input spacing and focus highlight ([assets/user-note-new-project-inputs.png](../assets/user-note-new-project-inputs.png)). [Design round corners, window edge and inputs](074-design-round-corners-window-edge-and-inputs.md) handles those three. This audit covers everything else and must not repeat them.
- Surfaces to cover: the title bar and in-app menus, Binder (tree, rename, drag, context menu), editor and live preview, Find and Replace, New project dialog, About, Keyboard shortcuts, Save failed and the other dialogs, empty states, focus mode, light and dark.
- Never use the user's real screen. Run the front end with Vite and drive it with T3's preview tools, or use the isolated virtual KWin session from the user's CLAUDE.md. Never use `ydotool`. The Emil auditors record video, so keep recordings in the scratchpad, not the repo.

## Done when

- [ ] A findings file `assets/075-ui-audit-findings.md` lists each finding with the surface, the skill that found it, severity, and whether the fix is a design-system change, an app change or both.
- [ ] Each design-system change is grouped into a short proposal list the next design ticket can take, and each app-only fix is a surfaced ticket.
- [ ] No file under `apps/` or `design-system/` changes.

## Handoff

Branch `t3/ui-audit-with-ui-skills`. Round 0 of the council (no audit yet). Context hit 153k, so this thread stopped.

Done: harness and a partial findings file `assets/075-ui-audit-findings.md` (F01 to F11, plus a draft design-system proposal list). No file under `apps/` or `design-system/` changed.

Harness (outside the repo, in the first thread's scratchpad `/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-19cb7386-c0c72a9a2217b47c/a795b137-6a66-47eb-b076-721ff0e5cf48/scratchpad/`): `scenario.js` (mock Tauri IPC, query `?s=project|start|trash|emptydoc|longname|failed`, `&theme=light|dark`), `menu.js`, `mock-ipc.js` (built with `bun build tests/e2e/mock-entry.ts --format=iife`), `proxy.mjs` (port 1431, injects them into Vite on 1420). Start with `bun run dev` in `apps/desktop` and `node proxy.mjs <scratchpad>`. Rebuild them if the folder is gone. T3 `preview_snapshot` returns a very large dump each time, so use `preview_evaluate` for measurements and snapshot only for key screenshots. The vite dev server and proxy may still be running (kill only those).

Left, in order: finish "Still to audit" in the findings file, run the skills `interrupt-ui`, `improve-animations` and `find-animation-opportunities` as written (read only), copy 4 to 6 key screenshots into `assets/075-shots/`, group findings into the design-system proposal and the surfaced app-only tickets, deslop is not needed (no code), run the council on the findings file, write the decision report `assets/075-ui-audit-with-the-ui-skills-report.md`, commit, push, run the Timing close, delete this section.

Read first: the findings file, `apps/desktop/src/styles.css`, `Binder.tsx` (context menu at line 393 positions at clientX and clientY with no edge clamp, unchecked), `MenuBar.tsx`, `SaveFailedDialog.tsx`, `OutsideChangeDialog.tsx`, `focusMode.ts`.
