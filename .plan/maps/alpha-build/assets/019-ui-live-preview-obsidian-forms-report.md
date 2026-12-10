# 019 Live preview: Obsidian forms, decision report

Branch `t3/ui-live-preview-obsidian-forms-019` (continues `t3/live-preview-obsidian-forms-2` at `e37b6c8`). Three implementer threads; this one verified and closed. Council: Claude seat only (`single-mode`, Gemini and GPT out of quota).

## Decisions

| # | Question | Options | Choice | Made by | Audit |
| --- | --- | --- | --- | --- | --- |
| 1 | Who resolves `[[Name]]` in the UI? | Ask the core per link, or resolve in the UI from the Binder tree it already holds | UI resolver (`linkIndex.ts`) with the core's rules, proved by the shared `fixtures/links/resolution.json` parity test (Rust `links_fixtures.rs`, TS `linkIndex.test.ts`) | Map notes, implementer | Approved |
| 2 | How do Project images load? | New core command returning bytes, or Tauri asset protocol | Asset protocol; `WindowHost::allow_project_assets` adds each opened Project once (`protocol-asset` feature, `assetProtocol` in `tauri.conf.json`) | Map notes, implementer | Approved; built-app run deferred (see 6) |
| 3 | Where do image blocks come from? | View plugin, or a state field | `imageBlocksField` in `decorations.ts`: CodeMirror does not allow block widgets from a view plugin | Implementer | Approved |
| 4 | Image block height when the cursor shows the source line | Collapse the source, or keep line height | `.lp-embed-src` has `line-height: 0`; a layout test checks that every line keeps its top and the block keeps its height | Implementer | Approved |
| 5 | Link click and missing link | Silent, dialog, or status text | Click opens the Document and expands its parent Folders; a missing link shows in the status bar for 4 s; a save failure or conflict is never hidden by it (audit round 1) | Implementer, auditor | Approved |
| 6 | Built-app Done test | Isolated KWin run, or narrow to Rust, Vitest and Playwright | One bounded attempt on an isolated KWin: the debug app rendered the Binder in the real WebKit webview, but KWin's Remote Control prompt blocks xdotool and the host has no tauri-driver. Narrowed; a built-app check task is surfaced, blocked by ticket 028 | Implementer | Disclosed to the audit |
| 7 | Show the forms match the approved mock in light and dark | Screenshot, or computed-style comparison with the mock | `mockFidelity.test.ts` loads the ticket-014 mock and compares colour, decoration and radius of a Document link, a missing link and the image block with the editor in both themes (audit round 1 blocking problem) | Auditor, implementer | Approved |
| 8 | `<mark>`, coloured highlight emoji, `%%` notes | Render, or keep as source | Per tickets 018 and 005: `<mark>` stays source, the emoji stays visible, notes stay source; fixture rows added | Dialect | Approved |
| 9 | Image path `../` handling | Regex strip, or resolve segments | Resolve `.` and `..` segments (audit minor, fixed) | Auditor, implementer | Approved |

## Audit

- Round 1 (Claude seat, sonnet): DISAPPROVE 7. Blocking: nothing checked the forms against the mock in light and dark. Minor: asset protocol never run in a built app; extensionless names count as Documents; `../` regex; link message hides a save failure.
- Fixes: mock-fidelity test extended, `localTarget` rewritten, status bar precedence.
- Round 2 (same seat): APPROVE 8. Two minor problems, both declined: the fidelity test compares colour, decoration line and radius but not the dashed style or block layout (the layout test covers the image block height; dashed style is set by the same CSS rule the mock uses); the built-app image load is unrun (decision 6).
- Minor problems declined: 3 in all (the two round-2 ones above, and: extensionless files count as Document targets in `targetsOf`: the real app's names carry `.md`; bare names exist for the e2e mock until ticket 040 merges).

## Verification

`cargo fmt --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo nextest run --workspace` (408 pass), `LAZULI_BROWSER=chromium bun run ci` (Biome, tsc, Vitest, Playwright 18 pass; tauri-driver smoke suite skipped, no tools on this host). Biome failures from the earlier threads (import order, format, a void return) were fixed in this thread. No CI run was started on GitHub.

## Portability checks

Rust asset-scope test compares the Project's folder name only, no path separators or `mv`/`cp`. The links parity test reads shared JSON and uses no filesystem. Playwright test uses no key chords. No test depends on case-sensitive names.
