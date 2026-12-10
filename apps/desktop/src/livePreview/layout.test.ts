import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { expect, test } from "vitest";
import "../../../../design-system/tokens.css";
import { livePreview } from "./index";

const DOC = [
  "# Title",
  "",
  "Plain with **bold**, *it*, ~~gone~~, `code` and [a link](https://x.org).",
  "",
  "> quoted **line**",
  "> second line",
  "",
  "- one",
  "  - nested",
  "- two",
  "1. first",
  "",
  "***",
  "",
  "```js",
  "const a = 1;",
  "```",
  "",
  "Set\n===",
  "",
  "%%kept note%% and ^[foot] end",
  "",
  "last line",
].join("\n");

function tops(view: EditorView): number[] {
  return [...view.dom.querySelectorAll<HTMLElement>(".cm-line")].map(
    (el) => Math.round(el.getBoundingClientRect().top * 100) / 100,
  );
}

test("moving the cursor to any line never changes the top of any other line", () => {
  const parent = document.createElement("div");
  parent.style.width = "900px";
  document.body.append(parent);
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: DOC,
      selection: { anchor: DOC.length },
      extensions: [livePreview()],
    }),
  });
  view.measure();
  const baseline = tops(view);
  expect(baseline.length).toBeGreaterThan(20);
  for (let n = 1; n <= view.state.doc.lines; n++) {
    const line = view.state.doc.line(n);
    view.dispatch({ selection: { anchor: line.from + Math.min(2, line.length) } });
    view.measure();
    expect({ line: n, tops: tops(view) }).toEqual({ line: n, tops: baseline });
  }
  expect(view.state.doc.toString()).toBe(DOC);
  view.destroy();
});
