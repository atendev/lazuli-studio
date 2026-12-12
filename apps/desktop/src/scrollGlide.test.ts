import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, expect, test } from "vitest";
import { stopScrollGlide } from "./scrollGlide";

let view: EditorView | undefined;

afterEach(() => {
  view?.destroy();
  view?.dom.parentElement?.remove();
});

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

test("a press in the text stops a smooth scroll that is still gliding", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  view = new EditorView({
    parent: host,
    state: EditorState.create({
      doc: Array.from({ length: 2_000 }, (_, i) => `line ${i}`).join("\n"),
      extensions: [stopScrollGlide, EditorView.theme({ "&": { height: "300px" } })],
    }),
  });
  const scroller = view.scrollDOM;
  await sleep(50);

  scroller.scrollTo({ top: 8_000, behavior: "smooth" });
  await sleep(80);
  const pressed = scroller.scrollTop;
  view.contentDOM.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
  document.dispatchEvent(new MouseEvent("mouseup", { button: 0, bubbles: true }));
  await sleep(800);

  expect(pressed).toBeLessThan(8_000);
  expect(Math.abs(scroller.scrollTop - pressed)).toBeLessThan(150);
});
