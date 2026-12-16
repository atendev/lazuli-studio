# Ticket 100: slim the Tauri shell, decision report

Branch `t3/slim-tauri-shell-2` (cut from `t3/slim-tauri-shell` at `1d0ac43`). Council: round 1, claude 8, gemini 8, gpt skipped (Copilot credits 18, under the 20 floor). Verdict APPROVE.

## Result

- `shell.rs` 1099 to 980 lines. `dto.rs` 589 to 501. Production code (`src` of the desktop crate and core) is +301 -440, a net 139 lines fewer. The test helper `tests/common/mod.rs` adds 194 lines, so the whole diff is +529 -442.
- One poison-ignoring `lazuli_core::sync::lock` replaces four copies (shell, watch, project, native_menu).
- `Event::PrefsChanged` carries `Theme`; `FlushRequest` and the flush board use `u32`. The string round trips and the `u32::MAX` saturation are gone.
- `host.rs` `emit` and `emit_shell` `debug_assert!` and log when an event reaches a `Target` it cannot use. Release builds still drop it, now with a log line.

## Decisions

1. **Where the per-operation wrappers live.** Options: keep `Shell::item_*` and friends; have commands call `with_project` directly. Chose direct calls with a changes-tree flag, as the ticket says (implementer). `with_project` and `trasher()` became public. The wrappers `item_*`, `document_*`, `snapshot_write`, `save_copy`, `trash_empty` and `binder_get` are removed.
2. **How tests keep compiling.** Options: rewrite every test to call `with_project`; add a test-side trait. Chose a `ProjectActions` trait in `tests/common/mod.rs` over `with_project`, so tests keep their DTO calls (implementer, handoff 1).
3. **`Entry` state.** `Option<Bound { project, path }>` replaces two options that move together. `pick_label` extracted from `place_in_window` (implementer).
4. **Which enums go through `mirror_enum!`.** Chose CoreError, Section, Theme, ItemKind, MenuAction, SaveOutcome, ResolveChoice, ResolveOutcome. `ParentDto` stays by hand (tuple variant). `SnapshotReasonDto` stays by hand (fewer variants than the core by design). Both `match`es have no wildcard, so a new core variant stops the build (implementer).
5. **Wrong-`Target` events.** Options: make `Target` carry the event kind; `debug_assert` plus a log. Chose `debug_assert` plus a log, the smaller change the ticket allows (implementer).
6. **Flush token.** `u32` end to end instead of `u64` narrowed with saturation (implementer).
7. **Gates.** Ran locally: cargo fmt check, clippy `-D warnings`, `cargo test --workspace` (434 pass; `cargo-nextest` is not installed here), `bindings.ts` diff (none), `bun test scripts` (28 pass), contrast, tsc, biome ci. Could not run: Vitest browser (WebKit), Playwright, tauri-driver smoke (no WebKit tooling on this host). No CI run was started (billing block).

## Audit

| Seat | Round 1 | Score |
| --- | --- | --- |
| claude | APPROVE | 8 |
| gemini | APPROVE | 8 |
| gpt | skipped | - |

Problems raised, all minor, none blocking:

- claude: the new `debug_assert` arm in `host.rs` could panic on a legitimate pair that used to fall through. **Rebutted with evidence.** The `Event` enum has eight variants and all are matched. `Target::All` is only used for `PrefsChanged` (`shell.rs:749`), which the `_` target arm handles. Core events from `WindowSink` always use `Target::Window`. Raised by one seat, so no further round.
- gemini 1: `tests/common/mod.rs` duplicates the 14 `with_project` closures and flags from `commands.rs`, and net LOC across test code rises. **Declined.** The test helper is test-only. The production shrink is real (139 lines). Having tests drive the DTO calls through the same `with_project` seam keeps them stable. Sharing the closures with `commands.rs` would need a new production module, which the ticket does not ask for.
- gemini 2: `PrefsChanged` is matched with `_` as target, not `Target::All`, so a window-targeted `PrefsChanged` broadcasts quietly. **Declined.** Same arm as before the change, nothing sends it to a window, and one seat raised it.
- gemini 3: `ParentDto` has only `From<ParentDto> for Parent`, with no exhaustiveness check on the core `Parent`. **Declined.** Pre-existing; the tuple variant does not fit the macro, and the ticket names it as the exception.

## Not done / left for the master

- Map.md is untouched. The Decisions line is in the report to the master.
