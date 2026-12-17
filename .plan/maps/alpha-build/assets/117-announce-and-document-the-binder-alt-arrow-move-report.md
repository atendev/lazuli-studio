# 117 decision report

Council: single-mode (Claude seat only). Gemini and GPT out of quota. Round 1: APPROVE, score 8.

| Question | Options | Choice | By |
|---|---|---|---|
| Where is the live region? | Toast; hidden `aria-live` div beside the tree | Hidden `aria-live="polite"` div as sibling of the tree (a tree may only hold treeitems/groups). No `role="status"`: other tests and the status bar already use that role. | implementer |
| When does it announce? | On keypress; after `api.move` resolves | After success, so a failed move says nothing (the failure already shows Action failed) | implementer |
| Wording | Verb only; place in list | "B moved up. Position 1 of 4 in Manuscript." / "moved into F" / "moved out of F" | implementer |
| Shortcuts window | Separate list; new Binder group | New "Binder" group from `BINDER_KEYS`; arrows drawn as glyphs, spoken as Up/Down/Left/Right | implementer |
| Docs | Prose; table | `## Binder` table in `docs/formatting-shortcuts.md`; the docs test now covers it. `docs/v010-scope.md` Help line updated. | implementer |

Declined minor problems (3): drag-and-drop does not announce (out of ticket scope, surfaced); the "Item" title fallback (row always exists); index semantics unverified by the seat (tests assert the matching `api.move` index).

Gates run locally: tsc, biome ci, vitest chromium (769 pass), bun test scripts. WebKit, Playwright and smoke suite not run on this host. Light/dark visual check not done: the only CSS is a visually hidden element, and the Shortcuts rows reuse existing styles.
