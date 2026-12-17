# Decision report: About and Shortcuts windows (089)

Gates used: the runner's, no repo workflow override. Skipped by the master's brief: user commit gate (committed without asking), CI (billing blocks all runs), PR. Seats: claude (haiku) and gemini-4-neon; gpt seat out of quota.

| # | Question | Options | Choice | By |
|---|---|---|---|---|
| 1 | About with no version (F62) | blank; hide row; "Version unknown" | "Version unknown", plus a Close button, `user-select`, overflow fix | implementer |
| 2 | Shortcuts heading (F63) | keep; rename | h1 "Keyboard shortcuts"; the note moved to the Inline group | implementer |
| 3 | Shortcuts layout and row size (F64) | keep; wrap and sticky h1 | wrap, sticky h1, row and kbd tokens in `:root`, 28px rows | implementer |
| 4 | Title bar shows document (F68) | window title only; in-bar pair | `WindowFrame` `doc` prop, `ProjectWindow.onOpenDoc`, App state, `.tb-pair` spans "doc – project" with edited dot | implementer |
| 5 | Native title on macOS (gemini r2, blocking) | skip macOS; setTitle | `getCurrentWindow().setTitle` in `App.tsx` inside a promise, plus `core:window:allow-set-title` | implementer, gemini |
| 6 | Narrow title bar (gemini r2, minor) | min-widths; percent cap; weighted shrink | weighted shrink (doc 4, project 1), `.tb-doc` min 4ch, `.tb-proj` min 6ch max 24ch, dot outside the clipped span. A 30% cap was tried and rejected: it resolved against the content-sized pair and cut normal names (gemini r3, blocking) | implementer, gemini |
| 7 | Licence or site link in About | add; skip | skipped, no public URL exists | implementer |
| 8 | Window sizes in Rust | change; keep | kept, outside F62-F68 | implementer |

Audit: r1-r2 earlier thread (claude APPROVE 8, gemini DISAPPROVE 6). r3 claude APPROVE 8, gemini DISAPPROVE 6 (percent cap). r4 claude APPROVE 8, gemini APPROVE 8.

Declined minors: (a) `.catch(() => {})` swallows a failed setTitle: a title update is cosmetic and the sync throw outside Tauri was fixed. (b) Fixed min-widths pad names under 4ch or 6ch and clip below about 10ch of centre track: the bar's centre track never gets that narrow above the 480px minimum window width, and the smaller min-width was chosen to keep the gap invisible.

Not verified on this host: WebKit, Playwright, smoke suite, macOS native title. Verified: chromium Vitest (636), tsc, biome (8 known warnings), cargo fmt/clippy/test, bun test scripts, contrast.
