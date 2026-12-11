# Ticket 038 decision report

Single-model council (Claude seat only): Gemini weekly quota used up, Copilot credits 18 <= 20. Round 1: APPROVE, score 8, four minor problems.

| Question | Options | Choice | By | Verdict |
| --- | --- | --- | --- | --- |
| Where do the three checks live? | Smoke suite, or the release checklist (030) | New `editor.spec.ts` in the smoke suite; wdio's `*.spec.ts` glob picks it up with no config edit | implementer | approved |
| How to find the app's process id without touching anything else? | `pkill` by name; the driver's child by parent id; scan `/proc` | `proc.ts` `findOwnProcess`: command name `lazuli-desktop` and `LAZULI_DATA_DIR=<this run's mkdtemp folder>` in its environment, exactly one match or fail. WebKit helpers share the variable, so the command name excludes them | implementer | approved |
| How to prove the exit? | Poll `/proc/<pid>`; read the driver's session | `hasExited` polls `/proc/<pid>/stat` and counts a zombie as exited, up to 30 s | implementer | approved |
| How to make the Document dirty at the SIGTERM? | Type, wait, signal; insert and signal at once | Click the editor and look up the pid first, then one `insertText`, a check that the file is still empty, and the signal in the next call. The check fails the test if the 1 s save beat the signal, so a pass always proves a flush | implementer | approved |
| Byte for byte | Trim like `project.spec.ts`; exact compare | Exact `Buffer` compare with a non-ASCII sentence, repeated after 2.5 s so a second write would show | implementer | approved |
| Unchanged mtime | Fresh file; old mtime | Set both files' mtime to one hour ago with `utimes`, open Idle, Sentence, Idle, wait 2.5 s, compare mtime and bytes | implementer | approved |
| Where does SIGTERM sit? | Own file; last in `editor.spec.ts` | Last in `editor.spec.ts`, because it ends the app. Each spec file gets a fresh session and data dir | implementer | approved |
| Unit test of the helper | None; bun test | `scripts/smoke-process.test.ts` runs the helper against real `sleep` processes | implementer | approved |

Declined minor problems: the zombie branch of `hasExited` has no test (a reliable zombie is hard to build in bun test); "found 2" if an earlier session's app lives on (a spurious failure, never a false pass, and the driver closes each app). Rebutted: partial-file compare (core saves by temp file and rename). Fixed: an empty `LAZULI_DATA_DIR` now throws instead of matching.

Not run here: the smoke suite (no WebKitWebDriver, tauri-driver or Xvfb). Its first real run is CI's Linux job. Open risk there: wdio ends the last session of `editor.spec.ts` against a dead app; if CI shows a teardown error, move the SIGTERM test into its own spec file.
