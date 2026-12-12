---
type: task
blocked_by: []
assets: []
---

## Question

Scrolling the 10k-word chapter stutters. Find where the frames go and bring it to a smooth scroll. Found by release checklist row 19 (ticket 030) in the AppImage on Arch, KDE Wayland. The user's recording is `/home/aten/Videos/Screencasts/Screencast_20261211_105300.webm` (2880 by 1800, 60 fps): the picture holds still for 0.78 s at 8.2 s and for 0.2 s at 11.3 s while the chapter is on screen.

## What is known

- Ticket 018's measurements ran on a software-rendered virtual compositor and the smoke suite only bounds the worst scroll step at 300 ms, so neither would catch a 0.2 s to 0.8 s hitch on a real GPU.
- The user sees it in the AppImage and in the raw binary, in light and in dark, so it is not one package or theme. Not yet known: whether it stutters with the live preview's decorations off, or on a shorter chapter; whether it is the WebKitGTK compositing path on this machine (a Krohnkite floating window at a high-DPI scale) or our editor.
- A hidden renderer-fallback switch was part of the planning decision (`alpha-planning` 006 and 009) and was never built. It may be the quickest way to tell GPU compositing from our code; deciding that belongs here.

- 2026-12-12, from ticket 053: each pass through the chapter rewrote the scroll position about 10 times, by up to 2950 px, and re-guessed every line height each time. That is fixed (0 rewrites per pass). It may be part or all of this stutter, so have the user rerun row 19 on a build with the 053 fix before digging further. `assets/053-webkitgtk-harness/run.sh scroll-trace.py` logs the rewrites.

## Tests

- A repeatable scroll measurement on the 10k chapter that reports the worst frame gap, with a bound tighter than 300 ms. It can run on the smoke suite's virtual display, where it measures our code and not the GPU.
- The manual check: checklist rows 19 and 20 in the AppImage and the raw binary, light and dark, and a screen recording with no hold longer than a couple of frames.

## Done when

- [x] The cause is written in the Answer: our code, WebKitGTK compositing, or both.
- [x] **Done test:** checklist row 19 passes in the AppImage and the raw binary, light and dark, by the user on their desktop.

## Answer

The stutter was in our front end, and the fix for [053](./053-click-after-scroll-jumps-to-top.md) (`63673ba`) removed it. CodeMirror took its usual line height from short styled lines, so it re-guessed every unseen line and rewrote the scroll position about 10 times per pass, by up to 2950 px. Styled line text now sits in a span (`styledLineText`), and the rewrites are 0 per pass.

The user ran checklist row 19 on 2026-12-12 on the fixed raw binary and AppImage, in light and dark, with the wheel, the scroll bar and Page Up and Page Down. All passed on the same machine that stuttered before, so WebKitGTK compositing did not need a change.

How sure this is: the failing and passing builds differ in front-end code only by `63673ba`, which also moves `@codemirror/view` from 6.38.1 to 6.38.8. That is strong evidence for the fix, but nobody timed frames on the real GPU before or after, and no new screen recording was made.

**Automated check.** `preview.spec.ts` in the smoke suite times 40 scroll steps through the 10k chapter and prints the worst. Its bound drops from 300 ms to 200 ms (CI measured 106 ms and 134 ms before the fix). It guards against slow layout in our code only: it runs on a software renderer, and it has not been shown to fail on this stutter. `lineHeight.test.ts` covers the line-height cause. The new bound has not run in CI yet.

Excluded: the hidden renderer-fallback switch. It was not built, because no GPU problem has shown up.
