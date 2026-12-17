# 112 report: Delete and Put Back keys on Binder Trash rows

Council: single-mode (Claude seat only; Gemini and GPT out of quota).

| Question | Options | Choice | By |
|---|---|---|---|
| Key for Put Back | Enter, Backspace, Shift+Delete | Backspace on a top-level Trash row (mirror of Delete; no menu accelerator uses it; nested rows no-op as the menu disables them) | implementer |
| Key for removing | per-item purge, Delete opens Empty Trash | Delete on any Trash row opens the existing Empty Trash dialog (asks first, focus on Cancel). The core has no remove-one command (`trash.rs` has only `trash_empty`), and Rust is out of scope | implementer |
| Ask first? | direct, confirm | confirm, via the existing dialog | implementer |
| Menu hint | none, Backspace | Put Back shows a Backspace hint | implementer |

Audit: r1 7, r2 APPROVE 8 (single-mode): Put Back test locator anchored. Declined minor: dialog focus assertion (covered by EmptyTrashDialog tests).

Gates: vitest chromium 763 pass, tsc, biome ci. WebKit, Playwright, smoke not run on this host. Light/dark not checked (no visual change; one kbd hint).
