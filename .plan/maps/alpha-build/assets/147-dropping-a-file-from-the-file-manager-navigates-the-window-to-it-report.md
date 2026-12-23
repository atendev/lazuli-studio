# Decision report: a dropped file navigates the window

Council: auto mode, two seats (GPT out of Copilot credits). Round 1: Claude APPROVE 8, Gemini DISAPPROVE 7. Round 2: Gemini APPROVE 8. Round 3: Claude APPROVE 8.

| Question | Options | Choice | Who | Verdict |
|---|---|---|---|---|
| Where to fix | Extend the page guard; turn Tauri's drop handler on | Page guard. The handler breaks Binder drag on Windows | Main thread | Accepted |
| What marks an outside file | `Files` only; `Files` or `text/uri-list` | Both, from a probe of the released AppImage | Main thread | Accepted |
| Web links | Block them; let them reach the editor | Let them through unless the list also names a file | Main thread, narrowed after round 1 | Accepted |
| Keep a file out of CodeMirror | Bubble handler; capture handler | Capture for `drop` | Main thread | Accepted |
| Explain the variation | Claim a cause; record what was measured | Record it. WebKitGTK decides after identical delivery; the step is not established | Gemini raised it, main thread measured | Accepted |

## Declined minor problems

- No rebuilt AppImage ran `dnd` (Claude). The released AppImage with the final guard injected covers its bundled WebKitGTK.
- The capture `drop` branch never ran on a real drop (Claude). No drop event arrives on Linux here; Windows is unverified.
- `dragover` listens in the bubble phase (Gemini). Deliberate, so the page handles it first; no component stops its propagation.
- An in-page drag with a non-http URI would be swallowed (Claude). No such drag exists: the Binder sets `text/plain` and editor images are not draggable.
- The internal WebKitGTK step is unknown (Claude). Finding it needs a debug WebKit build and would not change the fix.

## Gates and incidents

- Gate rules used: the runner's, as changed by the master brief. No commit question.
- Tests: tsc and biome pass; WebKit run 795 of 797. The two `longChapterClick.test.ts` failures also happen on the base commit. The guard file was changed once after that run, and its 5 tests pass.
- Incident: `run.sh` was given a raw binary. Its `--appimage-extract` step ran the app on the real desktop (PID 3866309, about 8 minutes) with the real data directory. Stopped on the master's order. `~/.local/share/studio.lazuli.app/state.json` was written at 03:01:51, when it was stopped. It still lists "Test Project"; its earlier contents are unknown. No file in that project changed. It was not edited or restored.
- The Docker image `mcr.microsoft.com/playwright:v1.65.2-jammy` was pulled for the WebKit tests and is still on the machine.
