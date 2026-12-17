import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { expect, test, vi } from "vitest";
import "../../../../design-system/tokens.css";
import { linksOf, parseText } from "../test-support/livePreview";
import { livePreview } from "./index";
import { clickLink, projectLinks, projectLinksFacet } from "./projectLinks";

const PROJECT = ["Manuscript/Chapter 1.md", "Manuscript/Chapter 2.md", "Research/map.png"];
const PIXEL =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='120'><rect width='200' height='120' fill='%23336'/></svg>";

const DOC = [
  "# Title",
  "",
  "before the picture",
  "",
  "![[map.png|200]]",
  "",
  "after the picture with [[Chapter 2]] and [[Gone]] and ==🔵marked==",
].join("\n");

function mount(doc: string, anchor: number): EditorView {
  const links = linksOf(PROJECT);
  const parent = document.createElement("div");
  parent.style.width = "900px";
  document.body.append(parent);
  return new EditorView({
    parent,
    state: EditorState.create({
      doc,
      selection: { anchor },
      extensions: [livePreview(), projectLinks(Object.assign(links, { imageUrl: () => PIXEL }))],
    }),
  });
}

async function settled(view: EditorView): Promise<void> {
  const imgs = [...view.dom.querySelectorAll("img")];
  await Promise.all(
    imgs.map((img) =>
      img.complete ? null : new Promise((ok) => img.addEventListener("load", ok)),
    ),
  );
  await new Promise((ok) => requestAnimationFrame(() => ok(null)));
}

function tops(view: EditorView): number[] {
  return [...view.dom.querySelectorAll<HTMLElement>(".cm-line")].map(
    (el) => Math.round(el.getBoundingClientRect().top * 100) / 100,
  );
}

test("an image block keeps its height and every line keeps its top when the cursor shows its source line", async () => {
  const view = mount(DOC, DOC.length);
  await settled(view);
  const image = view.dom.querySelector<HTMLElement>(".lp-image");
  expect(image).not.toBeNull();
  const height = image?.getBoundingClientRect().height ?? 0;
  expect(height).toBeGreaterThanOrEqual(100);
  const baseline = tops(view);
  const at = DOC.indexOf("![[map");
  view.dispatch({ selection: { anchor: at + 4 } });
  await settled(view);
  expect(view.dom.querySelector(".lp-embed-src")).not.toBeNull();
  expect(view.dom.querySelector(".lp-image")?.getBoundingClientRect().height).toBe(height);
  expect(tops(view)).toEqual(baseline);
  expect(view.state.doc.toString()).toBe(DOC);
  view.destroy();
});

test("a missing image stays source and draws no block", async () => {
  const view = mount("![[gone.png]]\n\nend", 17);
  await settled(view);
  expect(view.dom.querySelector(".lp-image")).toBeNull();
  expect(view.dom.querySelector(".lp-embed-src.lp-missing")).not.toBeNull();
  view.destroy();
});

test("a selection that touches a hidden wikilink marker shows its source again", async () => {
  const text = "see [[Chapter 2]] now";
  const view = mount(text, text.length);
  expect(view.dom.querySelectorAll(".lp-hide").length).toBe(2);
  for (const anchor of [4, 5, 8, 17]) {
    view.dispatch({ selection: { anchor } });
    expect(view.dom.querySelectorAll(".lp-hide").length).toBe(0);
  }
  view.dispatch({ selection: { anchor: 0, head: 5 } });
  expect(view.dom.querySelectorAll(".lp-hide").length).toBe(0);
  view.dispatch({ selection: { anchor: 20 } });
  expect(view.dom.querySelectorAll(".lp-hide").length).toBe(2);
  view.destroy();
});

test("a selection that touches a hidden image embed shows its source", async () => {
  const view = mount("![[map.png]]\n\nend", 16);
  expect(view.dom.querySelector(".lp-embed-src")).toBeNull();
  view.dispatch({ selection: { anchor: 2, head: 6 } });
  expect(view.dom.querySelector(".lp-embed-src")).not.toBeNull();
  view.destroy();
});

test("a click on a link opens the Document it resolves to, or says it is missing", () => {
  const links = linksOf(PROJECT);
  const open = vi.fn();
  const notify = vi.fn();
  links.open = open;
  links.notify = notify;
  const text = "[[Chapter 2#Start]] and [[Chapter 1|first]] and [[Gone]] and [[ ]]";
  const { state } = parseText(text);
  expect(clickLink(state, links, 4)).toBe(true);
  expect(open).toHaveBeenLastCalledWith("id-1");
  expect(clickLink(state, links, text.indexOf("first"))).toBe(true);
  expect(open).toHaveBeenLastCalledWith("id-0");
  expect(clickLink(state, links, text.indexOf("Gone"))).toBe(true);
  expect(notify).toHaveBeenLastCalledWith("No Document named Gone");
  expect(open).toHaveBeenCalledTimes(2);
  expect(clickLink(state, links, text.indexOf("and"))).toBe(false);
});

test("a click on the link text in the editor reaches the Document", () => {
  const view = mount("see [[Chapter 2]] now", 21);
  const links = view.state.facet(projectLinksFacet);
  const open = vi.fn();
  if (links) links.open = open;
  const el = view.dom.querySelector<HTMLElement>(".lp-wiki");
  expect(el).not.toBeNull();
  const box = el?.getBoundingClientRect();
  el?.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX: (box?.left ?? 0) + 3,
      clientY: (box?.top ?? 0) + 3,
    }),
  );
  expect(open).toHaveBeenCalledWith("id-1");
  view.destroy();
});
