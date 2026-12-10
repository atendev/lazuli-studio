import { syntaxTree } from "@codemirror/language";
import { type EditorState, type Extension, Facet, StateEffect } from "@codemirror/state";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import type { BinderDto } from "../bindings";
import { EMPTY_TARGETS, type Found, type ProjectTargets, targetsOf } from "./linkIndex";

/**
 * What the live preview knows about the open Project: the Documents and images a link can reach, built from
 * the Binder tree the window already holds, with the same resolution rules as the core (`linkIndex.ts`).
 * One object per window, shared by every Document's `EditorState`, so a Binder change reaches the editor
 * through `setTree` and never through a state of its own.
 */
export class ProjectLinks {
  private targets: ProjectTargets = EMPTY_TARGETS;
  private readonly listeners = new Set<() => void>();
  /** Opens the Document with this Binder id. Set by the window. */
  open: (docId: string) => void = () => {};
  /** Shows a short status message. Set by the window. */
  notify: (message: string) => void = () => {};

  /** `imageUrl` turns a Project-relative file path into an address the webview can load. */
  constructor(readonly imageUrl: (projectPath: string) => string) {}

  setTree(tree: BinderDto): void {
    this.targets = targetsOf(tree);
    for (const fn of this.listeners) fn();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** The Document a link target (the part before any `#` or `|`) reaches, or null when it is missing. */
  resolveDocument(target: string): (Found & { id: string; path: string }) | null {
    const hit = this.targets.docs.resolve(target);
    if (!hit) return null;
    const id = this.targets.docIds[hit.doc];
    const path = this.targets.docs.pathAt(hit.doc);
    return id !== undefined && path !== undefined ? { ...hit, id, path } : null;
  }

  /** The image file in the Project that an embed target reaches, or null. */
  resolveImage(target: string): { path: string } | null {
    const hit = this.targets.images.resolve(target);
    const path = hit ? this.targets.imagePaths[hit.doc] : undefined;
    return path === undefined ? null : { path };
  }
}

export const projectLinksFacet = Facet.define<ProjectLinks, ProjectLinks | null>({
  combine: (values) => values[0] ?? null,
});

/** Sent when the Binder tree changed, so the decorations are drawn again. */
export const linksChanged = StateEffect.define<null>();

/** The part of a wikilink target before any `#`: the Document's name or path. */
export function documentTarget(inner: string): string {
  const bar = inner.indexOf("|");
  const target = bar < 0 ? inner : inner.slice(0, bar);
  const hash = target.indexOf("#");
  return (hash < 0 ? target : target.slice(0, hash)).trim();
}

/** A link in the text at `pos`, as the click handler sees it. */
function wikiAt(state: EditorState, pos: number): { from: number; to: number } | null {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 0);
  while (node) {
    if (node.name === "WikiLink") return { from: node.from, to: node.to };
    node = node.parent;
  }
  return null;
}

/** What a click at `pos` does to the link under it: the Document to open, or a missing link's message. */
export function clickLink(state: EditorState, links: ProjectLinks, pos: number): boolean {
  const hit = wikiAt(state, pos);
  if (!hit) return false;
  const inner = state.doc.sliceString(hit.from + 2, hit.to - 2);
  const target = documentTarget(inner);
  if (target === "") return true;
  const found = links.resolveDocument(target);
  if (found) links.open(found.id);
  else links.notify(`No Document named ${target}`);
  return true;
}

const subscriber = ViewPlugin.fromClass(
  class {
    private off: (() => void) | null;
    private gone = false;
    constructor(private readonly view: EditorView) {
      const links = view.state.facet(projectLinksFacet);
      this.off = links
        ? links.subscribe(() =>
            queueMicrotask(() => {
              if (!this.gone) this.view.dispatch({ effects: linksChanged.of(null) });
            }),
          )
        : null;
    }
    update(_update: ViewUpdate): void {}
    destroy(): void {
      this.gone = true;
      this.off?.();
    }
  },
);

/** Gives the editor the Project's links: resolution for the decorations and the click that opens a Document. */
export function projectLinks(links: ProjectLinks): Extension {
  return [
    projectLinksFacet.of(links),
    subscriber,
    EditorView.domEventHandlers({
      click(event, view) {
        if (event.button !== 0 || !view.state.selection.main.empty) return false;
        if (!(event.target as HTMLElement).closest(".lp-wiki")) return false;
        const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos === null) return false;
        if (!clickLink(view.state, links, pos)) return false;
        event.preventDefault();
        return true;
      },
    }),
  ];
}
