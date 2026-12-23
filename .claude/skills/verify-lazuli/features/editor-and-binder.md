# Editor and Binder (rows 18 to 20, 30 to 34)

## Sub-features
Opening a long chapter; scrolling; typing latency; Binder drag and drop, Alt+Up/Down, Delete/Backspace/Trash, Find card.

## Driving it with this harness
`rows_window.py` times the first click to the chapter's opening line with a MutationObserver, collects `requestAnimationFrame` deltas while the wheel and Page Down run, and times keydown to the second animation frame for typed characters. `rows_binder.py` drags with real pointer events at human speed (30 steps, 0.04 s) and checks the files on disk.

## Gotchas
- Clicking a Document row hands focus to the editor (ticket 141), so keyboard rows focus the tree element first.
- Do not take a screenshot while a drag is held; it can cancel the drag.
- WebKit drops only when the last `dragenter` or `dragover` was cancelled, and a move that crosses into another element sends only `dragenter` (ticket 149).
