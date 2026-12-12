# 031 Cut v0.1.0: decision report

Scope set by the master: everything up to, not including, the merge to `main`, the `v0.1.0` tag and the publish. No commit-gate question (auto mode: commit every time). CI steps 6 and 7 skipped; no CI run started.

## Read this before tagging

The commit that gets tagged must not carry `[skip ci]` in its message. GitHub skips every `push` run for such a commit, tag pushes included, so the Release workflow would not start. This branch's commits carry the string. Merge to `main` with `git merge --no-ff` and a message without it.

Pushing a branch now starts a Linux CI run again (that is the fix below). This also applies to `wayfinder/alpha-build-master` after the merge, unless the head commit carries the skip string. A manual dispatch on the same ref shares the concurrency group and cancels the push run.

## Decisions

| Question | Options | Choice and reason | Who |
|---|---|---|---|
| `ci.yml` ran on no branch push since `b10d4c5` | `branches: ["**"]`; `branches: [main]`; leave it | `["**"]`: keeps the testing and release decision's "CI on every push". `[main]` drops it. Leaving it makes done-list item 2 impossible. Unproven until the first push run. | implementer |
| How to run Windows and macOS before `main` | `core` dispatch input; run them on every push; `main` only | A `core` input on `workflow_dispatch`, default off. macOS minutes count 10x. | implementer |
| First-release changelog | Keep the Fixed lines; Added only | Added only: the fixed defects were never in a release a user had. | implementer |
| Where release notes and known issues live | `docs/releases/0.1.0.md`; only in the draft release | Own file, pasted into the draft at publish. `docs/releasing.md` says so. | implementer |
| Changelog date | 2026-12-12; leave undated | 2026-12-12. Change it if the tag is pushed later. | implementer |
| `docs/releasing.md` step 10 named a GPU fallback switch and a future ticket 030 | Fix; leave | Fixed: `docs/release-checklist.md` says no ticket built the switch and the user dropped the row. | implementer |
| Local WebKit gate cannot launch on this host | Count Chromium; mark as not passed | Marked not passed. Item 2 covers it on the Linux CI job. | implementer |

## Verification

- Earlier thread: `bun run ci` passed fmt, clippy, 421 nextest tests, bindings, 28 script tests, contrast, tsc, Biome, then failed at Vitest browser (WebKit cannot launch). Vitest browser (523) and mocked Playwright (46) passed on Chromium.
- This thread: `cargo test --locked -p lazuli-cli --test kill_mid_save` 2 passed; `scripts/check-release-tag v0.1.0` matches.

## Audit

Single-mode, seat `claude` (haiku). Gemini skipped (weekly quota used up), GPT skipped (Copilot credits low).

| Round | Verdict | Score | Outcome |
|---|---|---|---|
| 1 | APPROVE | 8 | three minor, all fixed |
| 2 | DISAPPROVE | 6 | release commit not committed; CI evidence did not cover this ticket; fixed |
| 3 | DISAPPROVE | 7 | no YAML parse cited, GitHub rule unsourced, WebKit blocker status unstated; fixed |
| 4 | APPROVE | 8 | two minor (kill-mid-save rerun not recorded; `b10d4c5` cause not shown), both fixed |
| 5 | APPROVE | 8 | none |

Declined problems: none.

## Still waiting

CI on the release commit on all three systems, the tag, the draft release and its install checks, the checklist rows and Obsidian round-trip on the draft, and the user's download and launch.
