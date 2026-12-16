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

- [x] A findings file `assets/075-ui-audit-findings.md` lists each finding with the surface, the skill that found it, severity, and whether the fix is a design-system change, an app change or both.
- [x] Each design-system change is grouped into a short proposal list the next design ticket can take, and each app-only fix is a surfaced ticket.
- [x] No file under `apps/` or `design-system/` changes.

## Resolution

86 findings in [the findings file](../assets/075-ui-audit-findings.md). Ten design-system groups for the next design ticket, led by the missing `Inter` and `Literata` font files, the dialog frame (overflow, tall content, Save failed buttons) and one focus and state language. Sixteen app tickets surfaced, all listed in the file. Council: two seats, round 2, claude 8, gemini 8. Report: [decision report](../assets/075-ui-audit-with-the-ui-skills-report.md).

Timing: wall 3m, active 3m, user 0s, wait 0s, blocked 0s | setup 3m | tools 37 (0 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 156k | cost $1.39 sonnet-5-5
