import type { Extension } from "@codemirror/state";
import { decorationsPlugin, imageBlocksField, keptHint } from "./decorations";
import { frontmatterField } from "./frontmatter";
import { lazuliMarkdown } from "./grammar";
import "./livePreview.css";

export { findFrontmatter, lazuliLanguage, lazuliMarkdown } from "./grammar";

/** The live preview: the Lazuli grammar and the decorations drawn from its parse tree. */
export function livePreview(): Extension[] {
  return [lazuliMarkdown(), decorationsPlugin, imageBlocksField, keptHint, frontmatterField];
}
