import type { Extension } from "@codemirror/state";
import { lazuliMarkdown } from "./grammar";

export { findFrontmatter, lazuliLanguage, lazuliMarkdown } from "./grammar";

/** The live preview: the Lazuli grammar and the decorations drawn from its parse tree. */
export function livePreview(): Extension[] {
  return [lazuliMarkdown()];
}
