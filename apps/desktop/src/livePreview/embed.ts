import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { isImageName } from "./linkIndex";
import type { ProjectLinks } from "./projectLinks";
import type { ImageSpec } from "./widgets";

export const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** The width in `|400` or `|400x300`, or undefined. */
function widthOf(text: string): number | undefined {
  const m = /^(\d+)(?:x\d+)?$/.exec(text.trim());
  return m?.[1] ? Number(m[1]) : undefined;
}

/** A Markdown image path made into a Project path ending: decoded, with `./`, `../` and a leading `/` dropped. */
function localTarget(raw: string): string {
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    // keep the path as written
  }
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === ".." && parts.length > 0) parts.pop();
    else if (part !== "" && part !== "." && part !== "..") parts.push(part);
  }
  return parts.join("/");
}

/**
 * What an `Image` or `Embed` node draws: the image to show, `"missing"` when it names a Project image that is
 * not there, or `"kept"` when it is some other embed (shown as source).
 */
export function embedSpec(
  doc: Text,
  node: SyntaxNode,
  links: ProjectLinks | null,
): ImageSpec | "kept" | "missing" {
  const { from, to } = node;
  let target: string;
  let width: number | undefined;
  let alt: string;
  if (node.name === "Embed") {
    const inner = doc.sliceString(from + 3, to - 2);
    const bar = inner.indexOf("|");
    target = (bar < 0 ? inner : inner.slice(0, bar)).trim();
    width = bar < 0 ? undefined : widthOf(inner.slice(bar + 1));
    alt = target;
  } else {
    const url = node.getChild("URL");
    const marks = node.getChildren("LinkMark");
    const raw = url ? doc.sliceString(url.from, url.to).replace(/^<|>$/g, "") : "";
    const close = marks[1];
    if (!url || !close || SCHEME.test(raw)) return "kept";
    target = localTarget(raw);
    const label = doc.sliceString(from + 2, close.from);
    const bar = label.lastIndexOf("|");
    width = bar < 0 ? undefined : widthOf(label.slice(bar + 1));
    alt = width === undefined ? label : label.slice(0, bar);
  }
  if (!isImageName(target)) return "kept";
  const found = links?.resolveImage(target);
  if (!(links && found)) return "missing";
  const image: ImageSpec = { src: links.imageUrl(found.path), alt };
  if (width !== undefined) image.width = width;
  return image;
}
