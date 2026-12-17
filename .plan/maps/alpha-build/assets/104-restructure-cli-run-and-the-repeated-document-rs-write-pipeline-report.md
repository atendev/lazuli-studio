# 104 decision report

Build only, no grilling. Rust only: `crates/lazuli-cli/src/main.rs`, `crates/lazuli-core/src/document.rs`.

| Decision | Options | Choice | By |
|---|---|---|---|
| Split `run()` | keep match / one fn per command | one fn per command; `with_item` (open, resolve, change, `report_item`) serves rename, move, trash, put-back; `open_item` and `read_stdin` shared by cat, save, snapshot, save-loop | implementer |
| `SaveLoop` | keep hidden / debug-only | `#[cfg(debug_assertions)]` on variant, fn and `loop_text`; still hidden. Tests run in debug, so `kill_mid_save` is unchanged | implementer |
| `unwrap_or_default` (A4) | keep / propagate | new `to_value` helper replaces the three in snapshot, `outcome_json`, `report_item`. `main()`'s own error printer keeps one: it has nowhere to propagate to. Ticket line numbers had drifted (348, 386, 509 now) | implementer |
| document.rs pipeline | keep / helpers | `read_disk` (bytes, hash, text, envelope), `write_text` (encode, 16 MB check, atomic write, hash), `Project::open_for` (open-id check plus path). Used by `document_open`, `document_save` (both write paths) and `document_resolve` | implementer |
| `document_recreate` | use `write_text` / leave | left alone: it never had the size check, so sharing would change behaviour | implementer |

Audit: round 1, claude 9, gemini 8, gpt skipped (Copilot credits low). APPROVE.
Declined minors (Gemini only): eager `to_value` fails text-mode `snapshot` for a non-UTF-8 rescue path (an edge case; the serialise-failure bug is the one the ticket names); `document_recreate` not sharing `write_text` (see above).

Gates run: fmt, clippy `-D warnings`, `cargo test --workspace` (446 pass), `bun test scripts` (28), contrast (78 pairs). Not run: `tsc`, biome, vitest (no node_modules in this worktree, no TS touched), WebKit, Playwright, smoke, CI.
