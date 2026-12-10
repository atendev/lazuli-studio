import type { Extension } from "@codemirror/state";
import { decorationsPlugin, keptHint } from "./decorations";
import { lazuliMarkdown } from "./grammar";
import "./livePreview.css";

export { findFrontmatter, lazuliLanguage, lazuliMarkdown } from "./grammar";

/** The live preview: the Lazuli grammar and the decorations drawn from its parse tree. */
export function livePreview(): Extension[] {
  return [lazuliMarkdown(), decorationsPlugin, keptHint];
}
