import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, expect, test } from "vitest";
import "../../../../design-system/tokens.css";
import mockHtml from "../../../../.plan/maps/alpha-planning/assets/014-live-preview-mock.html?raw";
import { livePreview } from "./index";

/**
 * The approved live preview mock (ticket 014) is the reference. The test loads it in an iframe and reads the
 * computed style of the elements that carry the look (kept source characters, the writer's words in a kept
 * form, an external link, a highlight, the Properties pill) in its light and dark panes, then reads the same
 * properties from the real editor under data-theme light and dark.
 *
 * Tolerance: colours, families, radius and border colours must be identical; font sizes may differ by 0.5px
 * (the mock sets 17px on the pane and 0.84em on the span, the editor inherits the same 17px).
 * A pixel diff of the two pages is not used: the mock is a hand-built page with different markup, so any
 * such diff would measure the markup, not the look.
 */
const SIZE_TOLERANCE_PX = 0.5;

const DOC = [
  "---",
  "title: x",
  "---",
  "",
  "Mara left before the tide turned^[check tide tables]. A [link](https://x.org) and ==🔵lit== end",
  "",
  "last line",
].join("\n");

interface Look {
  color: string;
  background: string;
  fontFamily: string;
  fontSize: number;
  textDecorationLine: string;
  borderColor: string;
  borderRadius: string;
  paddingLeft: number;
  fontStyle: string;
}

function look(el: Element, view: Window): Look {
  const cs = view.getComputedStyle(el);
  return {
    color: cs.color,
    background: cs.backgroundColor,
    fontFamily: cs.fontFamily.split(",")[0]?.replace(/["']/g, "").trim() ?? "",
    fontSize: Number.parseFloat(cs.fontSize),
    textDecorationLine: cs.textDecorationLine,
    borderColor: cs.borderTopColor,
    borderRadius: cs.borderTopLeftRadius,
    paddingLeft: Number.parseFloat(cs.paddingLeft),
    fontStyle: cs.fontStyle,
  };
}

let frame: HTMLIFrameElement | undefined;
let view: EditorView | undefined;
afterEach(() => {
  frame?.remove();
  view?.destroy();
  frame = undefined;
  view = undefined;
  document.documentElement.removeAttribute("data-theme");
});

async function loadMock(): Promise<Document> {
  frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:0;top:0;width:1100px;height:800px;border:0";
  frame.srcdoc = mockHtml;
  await new Promise<void>((resolve) => {
    frame?.addEventListener("load", () => resolve(), { once: true });
    document.body.append(frame as HTMLIFrameElement);
  });
  const doc = frame.contentDocument;
  if (!doc) throw new Error("the mock did not load");
  return doc;
}

function mockLook(doc: Document, pane: "lzl" | "lzd") {
  const root = doc.querySelector(`.composite .pane.${pane}`);
  if (!root) throw new Error(`no ${pane} pane in the mock`);
  const win = doc.defaultView as Window;
  const keptMark = [...root.querySelectorAll("span.k")].find((e) => e.textContent === "^[");
  const keptWords = root.querySelector("span.kw");
  const ext = root.querySelector("a.xlink, .xlink");
  const hl = root.querySelector(".hl");
  const pill = root.querySelector(".pill");
  if (!keptMark || !keptWords || !hl || !pill) throw new Error("the mock lost an element");
  return {
    keptMark: look(keptMark, win),
    keptWords: look(keptWords, win),
    ext: ext ? look(ext, win) : null,
    highlight: look(hl, win),
    pill: look(pill, win),
  };
}

function editorLook(theme: "light" | "dark") {
  document.documentElement.dataset.theme = theme;
  const parent = document.createElement("div");
  parent.style.cssText =
    "width:900px;font-size:17px;background:var(--lz-bg-page);color:var(--lz-text-primary)";
  document.body.append(parent);
  view = new EditorView({
    parent,
    state: EditorState.create({
      doc: DOC,
      selection: { anchor: DOC.length },
      extensions: [livePreview()],
    }),
  });
  const q = (sel: string) => {
    const el = view?.dom.querySelector(sel);
    if (!el) throw new Error(`the editor has no ${sel}`);
    return el;
  };
  const out = {
    keptMark: look(q(".lp-kept-mark"), window),
    keptWords: look(q(".lp-kept-words"), window),
    ext: look(q(".lp-link-ext"), window),
    highlight: look(q(".lp-highlight"), window),
    pill: look(q(".lp-pill"), window),
  };
  parent.remove();
  return out;
}

function expectClose(actual: Look, expected: Look, keys: (keyof Look)[]) {
  for (const key of keys) {
    if (key === "fontSize" || key === "paddingLeft") {
      expect(Math.abs((actual[key] as number) - (expected[key] as number))).toBeLessThanOrEqual(
        SIZE_TOLERANCE_PX,
      );
    } else {
      expect({ key, value: actual[key] }).toEqual({ key, value: expected[key] });
    }
  }
}

for (const [theme, pane] of [
  ["light", "lzl"],
  ["dark", "lzd"],
] as const) {
  test(`the editor matches the approved mock in the ${theme} theme`, async () => {
    const mock = mockLook(await loadMock(), pane);
    const ours = editorLook(theme);

    expectClose(ours.keptMark, mock.keptMark, ["color", "fontFamily", "fontSize"]);
    expectClose(ours.keptWords, mock.keptWords, ["color"]);
    expectClose(ours.highlight, mock.highlight, ["background"]);
    expect(ours.highlight.borderRadius).toBe("2px");
    expectClose(ours.pill, mock.pill, [
      "color",
      "borderColor",
      "borderRadius",
      "fontSize",
      "paddingLeft",
    ]);
    expect(ours.ext.textDecorationLine).toBe("underline");
    if (mock.ext) {
      expectClose(ours.ext, mock.ext, ["color", "textDecorationLine"]);
    }
  });
}
