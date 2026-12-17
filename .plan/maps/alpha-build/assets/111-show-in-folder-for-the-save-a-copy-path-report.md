# 111 decision report

Council: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1 APPROVE 8. Declined minors: the Playwright spec was not run (no WebKit on this host); `SavedCopies` entries are not removed on window close and use `lock().unwrap()`.

| Decision | Options | Choice | By |
| --- | --- | --- | --- |
| How to reveal the file | register the opener plugin and grant `opener:allow-reveal-item-in-dir` with a path scope; call the plugin's `reveal_item_in_dir` from our own Rust command | own command, plugin used as a library and not registered, so the page has no opener permission and `capabilities/` is unchanged | implementer |
| What the page may reveal | any path; only the last copy this window wrote | `reveal_saved_copy` takes no path and reveals only the file this window's `save_copy` last wrote (`SavedCopies`, keyed by window label) | implementer |
| Plugin version | 2.7.3; 3.0.0-alpha.3 | `tauri-plugin-opener = "2"` (2.7.3), `default-features = false`; other Tauri plugins are 2.x | implementer |
| UI | button beside the path; menu | "Show in folder" small ghost button under the copied-to path | implementer |
| Failure | silent; error | error "Lazuli couldn’t open the folder. The copy is still saved." plus Details | implementer |

Tests: Vitest +2 (dialog flow incl. failure, window wiring); Playwright spec added in `saveFailed.spec.ts`, NOT run. Gates: cargo fmt, clippy -D warnings, cargo test --workspace, bun test scripts (28), contrast (78), tsc, biome (8 known warnings), vitest 691. `bindings.ts` regenerated. Light/dark check not done (a plain ghost button reusing existing styles).
