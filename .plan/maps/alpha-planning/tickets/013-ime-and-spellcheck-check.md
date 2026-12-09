---
type: prototype
blocked_by: ["002", "006"]
assets: []
---

## Question

The editor prototype could not check IME preedit or spellcheck headless. Does CodeMirror 6 in the Tauri window on a real Linux session handle IME input (fcitx5) and show spellcheck underlines, and what do Linux builds need to ship for dictionaries (enchant or hunspell)? The agent runs the prototype on a virtual display and the user tries input on their own desktop, or reports back from a localhost URL.

## Done when

- [ ] IME preedit and commit work in the prototype on a real session, or the gap and a workaround are recorded.
- [ ] Spellcheck underlines show, and the packaging needs for dictionaries are written down.
