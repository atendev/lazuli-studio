import type { BinderDto, NodeDto } from "../bindings";

/**
 * Link resolution in the editor. It is a port of the core's `links::LinkIndex::resolve` and must give the
 * same answer for every case in `fixtures/links/resolution.json` (the parity test in `linkIndex.test.ts`).
 * The rules are in `docs/markdown-dialect.md`, "Links between Documents".
 */

/** The key two names are compared by: Unicode NFC plus case fold, run until stable like the core's `names::fold`. */
export function fold(name: string): string {
  let key = name.normalize("NFC");
  for (;;) {
    const next = key.normalize("NFD").toUpperCase().toLowerCase().normalize("NFC");
    if (next === key) return key;
    key = next;
  }
}

/** Compares by code point, which is the order the core's string comparison gives. */
function compareCodePoints(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  const n = Math.min(x.length, y.length);
  for (let i = 0; i < n; i++) {
    const p = x[i]?.codePointAt(0) ?? 0;
    const q = y[i]?.codePointAt(0) ?? 0;
    if (p !== q) return p - q;
  }
  return x.length - y.length;
}

function stripMd(s: string): [string, boolean] {
  return s.length >= 3 && s.slice(-3).toLowerCase() === ".md" ? [s.slice(0, -3), true] : [s, false];
}

export type Found = { doc: number; ambiguous: boolean };

interface Entry {
  segs: string[];
  folded: string[];
  path: string;
}

/** The Documents (or image files) a link can reach, by Project-relative path with `/` separators. */
export class LinkIndex {
  private readonly entries: Entry[] = [];
  private readonly byName = new Map<string, number[]>();

  constructor(paths: readonly string[]) {
    paths.forEach((path, i) => {
      const [stem] = stripMd(path);
      const segs = stem.split("/");
      const folded = segs.map(fold);
      const last = folded[folded.length - 1];
      if (last !== undefined) {
        const list = this.byName.get(last);
        if (list) list.push(i);
        else this.byName.set(last, [i]);
      }
      this.entries.push({ segs, folded, path });
    });
  }

  get size(): number {
    return this.entries.length;
  }

  pathAt(doc: number): string | undefined {
    return this.entries[doc]?.path;
  }

  /** Resolves a link target: the part before any `#` or `|`, with or without `.md`. Null when nothing matches. */
  resolve(target: string): Found | null {
    const trimmed = target.trim();
    const [stem, hadMd] = stripMd(trimmed);
    const found = this.resolveStem(stem);
    return found === null && hadMd ? this.resolveStem(trimmed) : found;
  }

  private resolveStem(stem: string): Found | null {
    const wanted = stem
      .split("/")
      .filter((s) => s.length > 0)
      .map(fold);
    const last = wanted[wanted.length - 1];
    if (last === undefined) return null;
    const named = this.byName.get(last);
    if (!named) return null;
    const exact = named.find((i) => sameSegments(this.entries[i]?.folded, wanted));
    if (exact !== undefined) return { doc: exact, ambiguous: false };
    const matches = named.filter((i) => endsWith(this.entries[i]?.folded, wanted));
    if (matches.length === 0) return null;
    const [only] = matches;
    if (matches.length === 1 && only !== undefined) return { doc: only, ambiguous: false };
    let best = matches[0] ?? 0;
    for (const i of matches) {
      const a = this.entries[i];
      const b = this.entries[best];
      if (!(a && b)) continue;
      if (a.segs.length < b.segs.length) best = i;
      else if (a.segs.length === b.segs.length && compareCodePoints(a.path, b.path) < 0) best = i;
    }
    return { doc: best, ambiguous: true };
  }
}

function sameSegments(a: readonly string[] | undefined, b: readonly string[]): boolean {
  return a !== undefined && a.length === b.length && a.every((s, i) => s === b[i]);
}

function endsWith(a: readonly string[] | undefined, tail: readonly string[]): boolean {
  if (!a || tail.length > a.length) return false;
  const offset = a.length - tail.length;
  return tail.every((s, i) => a[offset + i] === s);
}

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"]);

/** True when `name` ends in an extension the editor draws as an image. */
export function isImageName(name: string): boolean {
  const dot = name.lastIndexOf(".");
  return dot > 0 && IMAGE_EXT.has(name.slice(dot + 1).toLowerCase());
}

/** What the editor can link to in one Project: its Documents and its image files, with the Binder ids. */
export interface ProjectTargets {
  docs: LinkIndex;
  docIds: string[];
  images: LinkIndex;
  imagePaths: string[];
}

export const EMPTY_TARGETS: ProjectTargets = {
  docs: new LinkIndex([]),
  docIds: [],
  images: new LinkIndex([]),
  imagePaths: [],
};

/**
 * Walks the Binder tree (Trash left out, since a trashed Document is not in the Project) and builds the
 * Project-relative paths the core resolves against: `Manuscript/Part 1/Chapter 1.md`.
 */
export function targetsOf(tree: BinderDto): ProjectTargets {
  const docPaths: string[] = [];
  const docIds: string[] = [];
  const imagePaths: string[] = [];
  const walk = (nodes: NodeDto[], prefix: string) => {
    for (const node of nodes) {
      const path = `${prefix}${node.name}`;
      if (node.children != null) walk(node.children, `${path}/`);
      else if (node.name.toLowerCase().endsWith(".md") || !node.name.includes(".")) {
        // The core sends a Document's file name; a bare title (no extension) names the same `.md` file.
        docPaths.push(node.name.includes(".") ? path : `${path}.md`);
        docIds.push(node.id);
      } else if (isImageName(node.name)) imagePaths.push(path);
    }
  };
  walk(tree.manuscript, "Manuscript/");
  walk(tree.research, "Research/");
  return {
    docs: new LinkIndex(docPaths),
    docIds,
    images: new LinkIndex(imagePaths),
    imagePaths,
  };
}
