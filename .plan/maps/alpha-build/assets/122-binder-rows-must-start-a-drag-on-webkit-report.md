# Decision report: Binder rows must start a drag on WebKit (122)

Branch `t3/binder-rows-webkit-drag-start`. Code change in `Binder.tsx`, `BinderRows.tsx`, `Binder.test.tsx`.

## Gates used
- Council in `single-mode` (Claude seat): Gemini and GPT are out of quota.
- Deslop skipped: the diff is two deletions, a test and two suppressions.
- CI skipped per the brief. Local: `bun run tsc` clean, `biome ci` exit 0 with only the two known warnings (121), Vitest 761 pass (56 files). No Rust touched. Playwright and the smoke suite do not run on this host.

## Decisions
1. **How to stop the redirect cancelling the drag.** Options: (a) delay the `e.currentTarget.focus()` to mouseup/dragend; (b) `preventDefault` on mousedown (would kill the drag); (c) take `tabIndex` off the rows so a press never focuses a row and the redirect has nothing to do. Choice: (c). The tree already owns focus and `aria-activedescendant`, so rows never needed their own focus; the 118 variants "no tabindex on rows" started the drag 5 of 5. Made by: implementer.
2. **Biome `useFocusableInteractive`** flags a `treeitem` without `tabIndex`. Choice: a `biome-ignore` on both row kinds with the reason (activedescendant pattern). Made by: implementer.
3. **Test.** A Vitest test checks rows carry no `tabindex`, a press leaves focus on the tree, the row is still `draggable` and `aria-activedescendant` points at it. Existing tests already cover arrows, F2 rename and the inset ring (66 Binder tests pass).

## Real-WebKit check
WebKitGTK `MiniBrowser` in an isolated virtual KWin (own `dbus-run-session`, own XDG dirs, socket `wl-agent`, `timeout 90`, `xdotool` on its own X display). The 118 harness (`118-harness-main.tsx.txt`) rendering the real fixed `Binder`, loaded WITHOUT `#nofocus`. Result: `dragstart` fired in 2 of 2 runs (Bravo, then Alpha; baseline was 0 of 4), `+dragging`, drop line followed the pointer, `dragend` fired. Only the harness stand-in parent was used, not the built Tauri app. Run 2's tail was cut by the harness timing, not by the fix.

## Not done
- Built Tauri app, macOS and Windows. Light/dark not checked (no style change).
