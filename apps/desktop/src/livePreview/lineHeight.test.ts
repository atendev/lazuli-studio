import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, expect, test } from "vitest";
import "../../../../design-system/tokens.css";
import "../styles.css";
import { chapter } from "../../tests/smoke/chapter";
import { livePreview } from "./index";

/**
 * CodeMirror takes its usual line height from any short line of bare text on screen and guesses every unseen line
 * from it. A code line or a heading is not a usual line: taking one as the sample moved the scroll position by
 * thousands of pixels (ticket 053).
 */
function mount(doc: string): EditorView {
  const host = document.createElement("div");
  host.className = "cm-host";
  host.style.cssText = "width:640px;height:640px;display:flex";
  document.body.append(host);
  return new EditorView({
    parent: host,
    state: EditorState.create({ doc, extensions: [...livePreview(), EditorView.lineWrapping] }),
  });
}

const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
};

afterEach(() => document.body.replaceChildren());

test("scrolling down the long chapter keeps one line height and never jumps", async () => {
  const view = mount(chapter(10_000));
  await settle();
  const usual = view.defaultLineHeight;
  const scroller = view.scrollDOM;
  const jumps: string[] = [];
  for (let i = 0; i < 400; i++) {
    const want = Math.min(scroller.scrollTop + 150, scroller.scrollHeight - scroller.clientHeight);
    scroller.scrollTop = want;
    await settle();
    if (Math.abs(view.defaultLineHeight - usual) > 0.5)
      jumps.push(`line height ${view.defaultLineHeight} at ${want}`);
    if (Math.abs(scroller.scrollTop - want) > 400) jumps.push(`${want} -> ${scroller.scrollTop}`);
    if (want >= scroller.scrollHeight - scroller.clientHeight - 1) break;
  }
  expect(jumps).toEqual([]);
  view.destroy();
}, 60_000);

test.each([
  ["a heading with the cursor on it", "## Short\n\n", 3],
  ["a code line", "```\nconst a = 1;\n```\n\n", 0],
  ["a scene break with the cursor on it", "---\n\nText.\n\n---\n\n", 13],
  ["open frontmatter", "---\ntitle: A\n---\n\n", 6],
  ["a math block", "$$\nx\n$$\n\n", 0],
])("%s does not change the usual line height", async (_name, head, cursor) => {
  const long = "A paragraph that is long enough not to be taken as a sample of one line. ".repeat(
    3,
  );
  const plain = mount(long);
  await settle();
  const view = mount(head + long);
  view.dispatch({ selection: { anchor: cursor } });
  await settle();
  view.dispatch({ changes: { from: view.state.doc.length, insert: `\n\n${long}` } });
  await settle();
  expect(view.defaultLineHeight).toBeCloseTo(plain.defaultLineHeight, 0);
  plain.destroy();
  view.destroy();
});
