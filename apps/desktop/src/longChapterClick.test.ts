import { history } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../../design-system/tokens.css";
import "./styles.css";
import { chapter } from "../tests/smoke/chapter";
import { findExtensions } from "./findPanel";
import { formatting } from "./formatting";
import { livePreview } from "./livePreview";
import { editingKeymap } from "./nativeEditing";
import { keymap } from "@codemirror/view";

/**
 * Ticket 053: in the built app, a click in the middle of the 10k-word chapter jumped to the top and selected
 * from the click to near the top. This mounts the chapter with the app's real extensions and stylesheet, scrolls
 * to the middle, clicks the middle of the window and checks where the caret lands.
 */
function mount(): EditorView {
  const host = document.createElement("div");
  host.className = "cm-host";
  host.style.cssText = "width:900px;height:640px;display:flex";
  document.body.append(host);
  return new EditorView({
    parent: host,
    state: EditorState.create({
      doc: chapter(10_000),
      extensions: [
        history(),
        ...livePreview(),
        formatting(),
        EditorView.lineWrapping,
        ...findExtensions(),
        keymap.of([...editingKeymap()]),
      ],
    }),
  });
}

test("a click after scrolling to the middle puts a caret there and leaves the scroll alone", async () => {
  const view = mount();
  await new Promise((r) => requestAnimationFrame(r));
  const scroller = view.scrollDOM;
  scroller.scrollTop = Math.floor((scroller.scrollHeight - scroller.clientHeight) / 2);
  await new Promise((r) => setTimeout(r, 300));
  const before = scroller.scrollTop;
  const rect = scroller.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const expected = view.posAtCoords({ x, y });
  await userEvent.click(page.elementLocator(scroller), {
    position: { x: rect.width / 2, y: rect.height / 2 },
  });
  await new Promise((r) => setTimeout(r, 300));
  const sel = view.state.selection.main;
  const line = view.state.doc.lineAt(sel.head).number;
  const total = view.state.doc.lines;
  console.log(
    `scrollTop before ${before} after ${scroller.scrollTop}; caret line ${line}/${total}; selection ${sel.from}-${sel.to}; expected pos ${expected}`,
  );
  expect(sel.empty).toBe(true);
  expect(Math.abs(sel.head - (expected ?? sel.head))).toBeLessThan(400);
  expect(Math.abs(scroller.scrollTop - before)).toBeLessThan(200);
});
