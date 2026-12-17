---
type: task
blocked_by: ["100", "101"]
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797499007
claimed_at: 2026-12-17T10:20Z
---

## Question

Can the e2e specs, the Rust shell tests and the restore specs share their setup code?

## What is known

- Findings D1, D2, D3 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- D1: ten e2e specs (for example `editor.spec.ts:28-52`) repeat `addInitScript`, a `__lazuliMockIPC` handler table and a `view` literal (`/tmp/lazuli-e2e/My Novel` appears in 11 files) with about 40 `as unknown as` casts, although `mock.ts` exports `mockTauri`. One variant taking a project view and a per-spec handler, an `aProject()` builder, one typed `window` declaration. Saves 300 to 400 lines. Then merge `focus.spec`+`focusPage.spec` and `saveFailed.spec`+`savefailedPage.spec`.
- D2: `apps/desktop/src-tauri/tests/{shell,menu,document}.rs` each define `struct Fake`, a `Rig`, `rig()`, `shell_in()` and `state_json()`; `make_project` is identical in `shell.rs:152` and `menu.rs:133`. Move to `tests/common/mod.rs`. Saves 250 to 350 lines.
- D3: `smoke/restore2.spec.ts` repeats `restore.spec.ts` setup (extract `restoreSupport.ts`, rename to `restoreTwoWindows.spec.ts`); `tree(...)` and `project(t, restore)` are redefined in four Vitest files though `fake.aProject()` exists; two `wait_until` helpers differ; the `tauri-driver` install repeats in `ci.yml` and `release.yml`.
- Blocked by [100](./100-slim-the-tauri-shell.md) and [101](./101-decompose-menubar-projectwindow-and-binder.md), which change the shell and the components these tests drive.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

Timing: wall 7m, active 7m, user 0s, wait 0s, blocked 0s | implement 3m, audit 4m (1 round) | tools 43 (7 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 124k | cost $1.50 sonnet-5-5

## Answer

Shared the duplicated test setup where the copies are really identical; kept the rest apart, with reasons in the [report](../assets/105-share-test-setup-e2e-mocktauri-project-builder-rust-common-fake-restore-spec-support-report.md).

- D2: `make_project` and `state_json` moved to `tests/common/mod.rs`. The three `Fake` structs record different calls and stay.
- D1: `mockDocuments`, `aProject`, `calls` and a typed `window` declaration in `e2e/mock.ts`; editor, find, formatting and links specs use them.
- D3: `smoke/restoreSupport.ts`, `restore2.spec.ts` renamed `restoreTwoWindows.spec.ts`; `aTree` and `aProjectWith` in `fakeBindings.ts`.
- Declined: the focus and saveFailed spec merges, the other e2e specs' own handlers, the `wait_until` helpers, the `tauri-driver` CI step.
- Not run here: all Playwright and wdio specs (checked by tsc, biome and reading).
