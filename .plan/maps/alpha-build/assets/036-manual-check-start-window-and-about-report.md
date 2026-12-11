# 036 manual check, start window and About: decision report

Audit: council auto mode, single Claude seat (Gemini weekly quota used up, Copilot credits 18 <= 20, both skipped). Round 1 Claude DISAPPROVE 7 (1 blocking rebutted, 2 minor fixed, 1 minor declined); round 2 Claude APPROVE 8. Declined: one minor (round 1, event simulated for the open failed dialog) and one minor (round 2, a long line; biome check passes from the repo root, whose line width allows it).

The check is written as a smoke spec, `apps/desktop/tests/smoke/startwindow.spec.ts`, with page-side helpers in `startwindowPage.ts`. It runs one app session in five tests. It has not run against the built app on this host (no WebKitWebDriver, tauri-driver or Xvfb); CI's Linux job is the real check. The selectors and helpers were run against the mocked UI in Chromium and read against the app source. `tsc --noEmit` and `biome check` (from the repo root) are clean.

| Decision | Options | Choice | By |
|---|---|---|---|
| Where the check lives | manual checklist (030) / smoke suite | smoke suite; only the window chrome of About goes to the checklist | implementer |
| Open failed dialog route | real second launch / menu / `project_open` plus the `open-failed` event | real `project_open` call (core rejects a plain folder with `NotAProject`), then the same `open-failed` event the shell sends. A second launch needs a session bus the CI job may lack and cannot be proved locally; the native picker cannot be driven over WebDriver | implementer |
| About window | click Help > About / load the route | the window is made only by the native Help menu, so the main window loads `/about` (the route the app serves in that window). Size, title and focus of the real About window are left to the manual checklist | implementer |
| Theme switch | native Theme menu / `prefs_set` | `prefs_set` over IPC, the call the menu makes. The spec also reads the saved value back with `prefs_get` | implementer |
| Theme assertions | exact colours / brightness and difference | page brightness above 0.8 in light and below 0.25 in dark, panel differs from page; no hard-coded token values | implementer |
| About version | hard-code / read | read from the workspace `Cargo.toml` and compare with `app_version` | implementer |
| Cargo.toml path (audit 1, minor) | `process.cwd()` / `import.meta.url` | `import.meta.url`, as `wdio.conf.ts` does | council seat, fixed |
| Redundant parentheses (audit 1, minor) | keep / remove | removed | council seat, fixed |
| Never run in the built app (audit 1, blocking) | wait for CI / rebut | rebutted: the Done when asks that the suite cover the items, and CI's Linux job runs the suite; the host cannot run WebKit | council seat, rebutted |
| Event simulated for the open failed dialog (audit 1, minor) | simulate less / accept | declined: the payload matches `OpenFailureDto` and the rejection is the real core's | council seat, declined |
| Long line at `startwindow.spec.ts:28` (audit 2, minor) | wrap / keep | declined: `biome check` is clean | council seat, declined |

Skipped gates: Jev audit (parent ran it), commit-gate question, CI steps 6 and 7 (child brief).
