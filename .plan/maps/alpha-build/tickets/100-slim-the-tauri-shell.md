---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797425913
claimed_at: 2026-12-16T13:30:00Z
---

## Question

Can `shell.rs` (1099 lines) shrink to lifecycle only, with `dto.rs` enums mirrored by one macro and the theme carried as an enum?

## What is known

- Findings B2, B3, A4 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- B2: `Shell::item_*`, `document_*`, `snapshot_write`, `save_copy` and `trash_empty` (about 786-918) wrap `with_project` again; each operation is written three times. Commands call `with_project` directly (with a changes-tree flag) and `Shell` keeps lifecycle (open, close, flush, menu, exit). `Entry` holds `Option<Bound { project, path }>` instead of two options that move together; extract `pick_label` from `place_in_window`. Saves about 150 lines.
- B3: `CoreErrorDto`, `SectionDto`, `ItemKindDto`, `ParentDto`, `MenuActionDto` and `ThemeDto` mirror core enums by hand. A `mirror_enum!` macro emits the enum, both `From` impls and an exhaustiveness check. Saves 120-150 lines. `Event::PrefsChanged` carries `theme: String`, so `host.rs:333-339` and `shell.rs:735-745` round-trip strings with a silent `System` fallback; carry the enum.
- A4 (shell part): `host.rs` `emit` (line 391, `_ => Ok(())`) silently drops an event sent to the wrong `Target`; make `Target` carry the event kind or `debug_assert`. `u32::try_from(token).unwrap_or(u32::MAX)` (line 374) saturates a flush token; use `u32` end to end. Tests call the `Shell` methods, so keep them compiling.
- The poison-ignoring `lock()` helper is copied in `shell.rs:212`, `watch.rs:158`, `project.rs:193` and `native_menu.rs:104`; keep one (B11).

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

## Handoff

Branch `t3/slim-tauri-shell`, SHA in the latest `wip:` commit. Master branch: `wayfinder/alpha-build-master`. Audit round: 0 (no council run yet).

Done (all compiles with `cargo check --workspace --all-targets`; nothing run yet):
- `lazuli_core::sync::lock` is the one poison-ignoring lock; `watch.rs`, `project.rs`, `shell.rs` and `native_menu.rs` use it.
- `Event::PrefsChanged` carries `Theme`; `Event::FlushRequest` and `FlushBoard` use `u32`; `host.rs` no longer round-trips strings or saturates the token.
- `host.rs` `emit` and `emit_shell`: wrong `Target` now `debug_assert!`s and logs instead of dropping silently.
- `dto.rs`: `mirror_enum!` covers CoreError, Section, Theme, ItemKind, MenuAction, SaveOutcome, ResolveChoice, ResolveOutcome (589 to 501 lines). `ParentDto` and `SnapshotReasonDto` stay by hand: ParentDto has a tuple variant, SnapshotReasonDto has fewer variants than the core.
- `shell.rs`: `Entry.bound: Option<Bound>`, `pick_label`, pass-through `item_*`, `document_*`, `snapshot_write`, `save_copy`, `trash_empty`, `binder_get` removed; `with_project` and `trasher()` are public and `commands.rs` calls them.
- Tests: `tests/common/mod.rs` has a `ProjectActions` trait over `with_project`, so tests keep their DTO calls.

Left, in order:
1. `cargo clippy --workspace --all-targets -- -D warnings` (check `useless_conversion` inside `mirror_enum!`), `cargo nextest run --workspace`, `bun scripts/ci.ts` gates that work here (bindings.ts diff, tsc, biome, bun test scripts). Say which gates could not run (WebKit, Playwright, smoke).
2. Check `git diff --shortstat wayfinder/alpha-build-master` for `shell.rs` line count.
3. Run `deslop` on the diff, base `wayfinder/alpha-build-master`.
4. Council audit (rounds start at 1), judge against Done when.
5. Decision report to `.plan/maps/alpha-build/assets/100-slim-the-tauri-shell-report.md`, commit, record resolution in this ticket (delete this section), Timing close, push without force, return DONE.

Files to read first: `apps/desktop/src-tauri/src/shell.rs`, `dto.rs` (top macro), `host.rs` (`emit`), `commands.rs`, `tests/common/mod.rs`.
