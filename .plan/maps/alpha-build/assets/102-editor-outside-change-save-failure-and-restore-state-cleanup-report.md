# 102 decision report

Council: two seats (gemini, claude; gpt skipped, Copilot credits 18). Round 1: APPROVE, claude 8, gemini 8. gpt skipped.

| Decision | Options | Choice | By |
|---|---|---|---|
| B7 base update | repeat four times / `setBase(cur, text, hash)` | `setBase`; `cacheCurrent` stays at call sites (the Saved arm never cached) | implementer |
| `flush()` alias | keep / delete | deleted; callers use `saveNow()` | implementer |
| dirty cost | cache in `onDocChanged` / memo keyed on doc identity and base text | memo on (doc, savedText); safe across every state change path | implementer |
| words per publish | cache / leave | left: `countWords` already caches per doc (wordCount.ts:119) | implementer |
| B8 | `guarded(kind, call, onOk)` in outsideChange; diff to textDiff.ts; BusyTracker to busyTracker.ts | done; epoch order and publish points unchanged | implementer |
| B9 | type `Snapshot.error` and `outsideError` | `Snapshot.error: CoreErrorDto \| null` via `coreErrorOf`; `outsideError` stays unknown, since the dialog shows text for non-core errors too and null would hide it | implementer |
| B10 | booleans / `shown: FailureView \| null` + `alerted` | done; `patch` ignores updates while shut | implementer |
| C3 | drop finiteness checks; rename `restoredFailed`; move flush handler | `clampCursor` and scroll use `?? 0`; `takeFailedRestore`; `useCloseFlush(controller, writeState)` in SaveFailedDialog.tsx; NaN test line removed | implementer |

Declined minor problems:
- claude 1: no consumer reads `Snapshot.error` (grep of src), so the null for non-core errors changes nothing.
- claude 2: restore values come typed `number | null` from the bindings, the ticket asks for the checks to go.
- gemini 1: the old code also published `working: true` at begin and again at end; behaviour is the same.

Gates run: tsc clean, biome 10 known warnings, vitest chromium 606 pass, cargo fmt check clean. No Rust changed, so clippy, cargo test and the scripts tests were not run. WebKit, Playwright and the smoke suite do not run on this host.
