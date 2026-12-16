# 101 decompose MenuBar, ProjectWindow and Binder: decision report

Audit: council auto mode (two seats; GPT skipped, Copilot credits 18). Round 1: Claude APPROVE 9 (1 minor declined), Gemini APPROVE 8 (3 minor: 2 fixed, 1 wording only). Round 2 (confirming the two fixes): Claude APPROVE 9, no problems; Gemini APPROVE 9, no problems. Declined minors: `binderAction` is no longer a `useCallback` (used only inside the per-render `actions` object and `createItem`); the "7 tests" claim was 6 (wording only, no code).

Line counts re-checked before editing: `MenuBar.tsx` 497 to 222, `ProjectWindow.tsx` 429 to 368, `Binder.tsx` 404 to 303. New files: `BinderGrip.tsx`, `StatusBar.tsx`, `BinderRows.tsx`, `binderFlow.ts`, `useMenuShortcuts.ts`.

| Decision | Options | Choice | By |
|---|---|---|---|
| Where menu navigation lives | keep in effect / pure `navReduce` in `menuModel.ts` | pure `navReduce(nav, key, ctx)` plus `entriesOf`, `itemEntry`, `separatorsBefore` in the model; 6 unit tests | implementer |
| Listener lifecycle | re-subscribe on `entries` change / subscribe once | `useMenuShortcuts` subscribes once and reads the latest state through a ref | implementer |
| `useBinderWidth` hook | add as the ticket says / skip | skipped: `useRestoreState` takes the width and returns `saveState`, so a hook owning the width would be circular; `BinderGrip` takes `onResize` and `onCommit` | implementer |
| Duplicate flows | keep two / one helper | `guarded` (flush, hook, run) and `createAndReveal` in `binderFlow.ts`; `ProjectWindow.createItem` goes through `api.create` | implementer, council seat (round 1 minor, fixed) |
| `BinderApi` void methods | keep `void` / `Promise<unknown>` | `Promise<unknown>` so `guarded` can await them | implementer |
| New Document and New Folder menu built three times | keep / one builder | `newItemMenu` in `Binder.tsx` | implementer |
| Binder rows | keep in the render function / extract | `SectionRow`, `TreeRow`, `RenameField` in `BinderRows.tsx` | implementer |
| id-less entry test | leave / cover | test appends an enabled entry with an empty id and expects `swallow` | council seat, fixed |
| `binderAction` as `useCallback` (minor) | restore / leave | left; only used in a per-render object | main thread, declined |

Gates run locally (Chromium, this host): tsc, biome ci (10 old CSS warnings), Vitest 606/606, Playwright mocked 56/56 (before the round 2 fixes), scripts tests, contrast. After the round 2 fixes: tsc, biome, Vitest re-run and green.
Not run: cargo gates (no Rust change), WebKit gates, smoke suite (host), remote CI (blocked, child brief).

Skipped gates: Jev audit (parent ran it), commit-gate question, CI steps 6 and 7 (child brief).
