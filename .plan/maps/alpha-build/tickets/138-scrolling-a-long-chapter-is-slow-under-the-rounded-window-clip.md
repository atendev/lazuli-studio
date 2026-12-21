---
type: task
blocked_by: []
---

## Question

Why did the median scroll step of the 10k-word chapter in `preview.spec` go from 30 to 46 ms to 58 ms, over its 50 ms budget?

## What is known

- 13 earlier CI runs were under the budget. The last green one is 49732572826 at `dfcf5d1`. Run 50708747848 was not.
- The bundled fonts (`2121eec`), the window corners (`f279754`) and the themed scrollbars (`79c636e`) were the suspects.

## Done when

- [x] The commit and the exact style are named by measurement.
- [x] The scroll is back at its old level with the budget unchanged.
- [x] The window corners look the same.

## Answer

An app slowdown, from the window corners of [079](./079-apply-the-074-corners-window-edge-and-inputs-in-the-app.md). `.frame-body` had `border-radius` and `overflow: hidden`, so everything in the window sat under a rounded clip. WebKit applies such a clip with a shader that runs on every pixel under it, on every scrolled frame. Without a GPU, as on CI, the CPU does that work.

Builds were compared on one machine with 4 cores, by the CPU time the web process used for 40 scroll steps:

| Build | Median step | CPU |
|---|---|---|
| `dfcf5d1`, last green | 49 ms | 3.4 s |
| `1be506b`, window corners | 194 ms | 23.2 s |
| `2121eec~1`, before the fonts | 191 ms | 23.2 s |
| `2121eec`, bundled fonts | 179 ms | 22.3 s |

On the current app, setting only that radius to 0 took a step from 117 to 21 ms. Hiding the edge line or making the page opaque did not bring the time back. The scrollbars came later than the slowdown.

Now each element that reaches a bottom corner (`.window`, `.status`, `.start`, `.about`, `.shortcuts`, `.scrim`) carries the radius itself, and the clip on `.frame-body` is square. On CI the median step went from 58 ms to 25 ms (run 50724650898). On the test machine, a first pass took 33 ms with the fix, about 75 ms without it and 28 ms for `dfcf5d1`.

Two tests guard it. One reads the corner pixels of all four windows. The other fails if anything above the editor clips to a rounded corner. The rule is in `design-system/foundations/layout.md`.

Left alone: the edge line is one transparent box over the whole window, and blending it costs about 14% of the CPU time of a scroll. Four thin strips looked the same and saved that, but the step time did not change, so the extra styles were not kept.

Not measured: a machine with a GPU, where the same shader costs far less.
