import { history } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../../design-system/tokens.css";
import "./styles.css";
import { keymap } from "@codemirror/view";
import { chapter } from "../tests/smoke/chapter";
import { findExtensions } from "./findPanel";
import { formatting } from "./formatting";
import { livePreview } from "./livePreview";
import { editingKeymap } from "./nativeEditing";

/**
 * Ticket 053: a click in the middle of the long chapter jumped to the top and selected from the click to the old
 * caret. WebKit 26 ignores `focus({ preventScroll: true })`, so a click that also focuses the editor scrolled back
 * to the old caret while the button was down. Only WebKit can fail the second test.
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

async function clickInTheMiddle(view: EditorView): Promise<void> {
  const scroller = view.scrollDOM;
  scroller.scrollTop = Math.floor((scroller.scrollHeight - scroller.clientHeight) / 2);
  await new Promise((r) => setTimeout(r, 300));
  const before = scroller.scrollTop;
  expect(before).toBeGreaterThan(2000);
  const rect = scroller.getBoundingClientRect();
  const expected = view.posAtCoords({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  });
  await userEvent.click(page.elementLocator(scroller), {
    position: { x: rect.width / 2, y: rect.height / 2 },
  });
  await new Promise((r) => setTimeout(r, 300));
  const sel = view.state.selection.main;
  expect(view.hasFocus).toBe(true);
  expect(sel.empty).toBe(true);
  expect(Math.abs(sel.head - (expected ?? -1))).toBeLessThan(400);
  expect(Math.abs(scroller.scrollTop - before)).toBeLessThan(200);
}

afterEach(() => document.body.replaceChildren());

test("a click in the focused editor puts a caret there and leaves the scroll alone", async () => {
  const view = mount();
  view.focus();
  await clickInTheMiddle(view);
  view.destroy();
});

test("a click that also focuses the editor does not scroll back to the old caret", async () => {
  const view = mount();
  view.dispatch({ selection: { anchor: 131 } });
  view.focus();
  const row = document.createElement("button");
  document.body.prepend(row);
  row.focus();
  expect(view.hasFocus).toBe(false);
  await clickInTheMiddle(view);
  view.destroy();
});
