import type { BinderDto, NodeDto, ParentDto, SectionDto } from "./bindings";
import { blockedNameReason } from "./names";

export type RowKind = "folder" | "document" | "image" | "pdf" | "other";

/** One visible row of the tree. */
export type Row = {
  node: NodeDto;
  section: SectionDto;
  depth: number;
  kind: RowKind;
  /** The parent Folder's id, or null at the top of a section. */
  parent: string | null;
  /** Position among the siblings. */
  index: number;
  open: boolean;
};

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"]);

const DOCUMENT_EXT = ".md";

/** The longest name the rename field takes, so a pasted paragraph cannot reach the core. */
export const RENAME_MAX_LENGTH = 200;

/** The core's rule: a Document is a file whose on-disk name ends in `.md` with something before it. */
function isDocumentName(name: string): boolean {
  return (
    name.length > DOCUMENT_EXT.length &&
    name.slice(-DOCUMENT_EXT.length).toLowerCase() === DOCUMENT_EXT
  );
}

/** What an Item is. The core sends the on-disk name, so a Document's name ends in `.md`. */
export function kindOf(node: NodeDto): RowKind {
  if (node.children != null) return "folder";
  if (isDocumentName(node.name)) return "document";
  const dot = node.name.lastIndexOf(".");
  if (dot <= 0) return "other";
  const ext = node.name.slice(dot + 1).toLowerCase();
  if (ext === "pdf") return "pdf";
  if (IMAGE_EXT.has(ext)) return "image";
  return "other";
}

/** What the Binder shows and rename edits: a Document's title (no `.md`), or the full name of anything else. */
export function titleOf(node: NodeDto): string {
  return node.children == null && isDocumentName(node.name)
    ? node.name.slice(0, -DOCUMENT_EXT.length)
    : node.name;
}

/** The rows the tree shows, in order, hiding the children of Folders that are not expanded. */
export function visibleRows(tree: BinderDto, expanded: ReadonlySet<string>): Row[] {
  const out: Row[] = [];
  const walk = (nodes: NodeDto[], section: SectionDto, depth: number, parent: string | null) => {
    nodes.forEach((node, index) => {
      const kind = kindOf(node);
      const open = kind === "folder" && expanded.has(node.id);
      out.push({ node, section, depth, kind, parent, index, open });
      if (open) walk(node.children ?? [], section, depth + 1, node.id);
    });
  };
  walk(tree.manuscript, "manuscript", 0, null);
  walk(tree.research, "research", 0, null);
  walk(tree.trash, "trash", 0, null);
  return out;
}

export function findNode(tree: BinderDto, id: string): NodeDto | null {
  const hit = (nodes: NodeDto[]): NodeDto | null => {
    for (const node of nodes) {
      if (node.id === id) return node;
      const inner = hit(node.children ?? []);
      if (inner) return inner;
    }
    return null;
  };
  return hit(tree.manuscript) ?? hit(tree.research) ?? hit(tree.trash);
}

/** True when `id` is `ancestor` or sits anywhere inside it. */
export function isWithin(tree: BinderDto, ancestor: string, id: string): boolean {
  const root = findNode(tree, ancestor);
  return (
    root != null &&
    (root.id === id ||
      findNode({ ...tree, manuscript: [root], research: [], trash: [] }, id) != null)
  );
}

/** Ids of every Folder in the tree, so a new tree can keep what the writer had open. */
export function folderIds(tree: BinderDto): string[] {
  const ids: string[] = [];
  const walk = (nodes: NodeDto[]) => {
    for (const n of nodes) {
      if (n.children != null) {
        ids.push(n.id);
        walk(n.children);
      }
    }
  };
  walk(tree.manuscript);
  walk(tree.research);
  walk(tree.trash);
  return ids;
}

/** Why `name` cannot rename Item `id`, or null. Names are compared with case folded, as on disk. */
export function renameProblem(siblings: NodeDto[], id: string, name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return "A name can't be empty so choose another.";
  const blocked = blockedNameReason(trimmed);
  if (blocked) return blocked;
  const self = siblings.find((s) => s.id === id);
  const file = self && kindOf(self) === "document" ? trimmed + DOCUMENT_EXT : trimmed;
  const key = file.toLowerCase();
  const clash = siblings.some((s) => s.id !== id && s.name.toLowerCase() === key);
  return clash ? "Name is already used here." : null;
}

export type Drop = { parent: ParentDto; index: number; into: string | null; before: string | null };

/**
 * Where a drop lands for a pointer over `over`. `fraction` is how far down the row the pointer is.
 * A Folder takes the middle half of its row ("into"); the top quarter and the bottom quarter place
 * the item before or after it. A dragged Item cannot go inside itself or its own descendants.
 * `index` is the Item's final position, as `item_move` takes it, so a move down inside one parent
 * counts the Item's own slot as already gone.
 */
export function dropTarget(
  tree: BinderDto,
  rows: Row[],
  dragId: string,
  overId: string,
  fraction: number,
): Drop | null {
  const over = rows.find((r) => r.node.id === overId);
  const dragged = rows.find((r) => r.node.id === dragId);
  if (!over || !dragged || isWithin(tree, dragId, overId)) return null;
  const parentOf = (r: Row): ParentDto => (r.parent ? { item: r.parent } : { section: r.section });
  const final = (parent: ParentDto, index: number): number => {
    const same =
      "item" in parent && parent.item
        ? dragged.parent === parent.item
        : dragged.parent === null && dragged.section === (parent as { section: string }).section;
    return same && dragged.index < index ? index - 1 : index;
  };
  if (over.kind === "folder" && fraction > 0.25 && fraction < 0.75) {
    const parent = { item: over.node.id };
    const end = over.node.children?.length ?? 0;
    return { parent, index: final(parent, end), into: over.node.id, before: null };
  }
  const after = fraction >= 0.5;
  const parent = parentOf(over);
  return {
    parent,
    index: final(parent, over.index + (after ? 1 : 0)),
    into: null,
    before: after ? null : overId,
  };
}

export type MoveKey = "up" | "down" | "out" | "in";

/**
 * Where Alt+Arrow puts the Item: up or down one place among its siblings, out to just after its
 * parent Folder, or in at the end of the Folder above it. `index` is the final position, as
 * `item_move` takes it. Null when the Item cannot go that way, or lives in the Trash.
 */
export function keyboardMove(
  tree: BinderDto,
  rows: Row[],
  id: string,
  key: MoveKey,
): { parent: ParentDto; index: number } | null {
  const row = rows.find((r) => r.node.id === id);
  if (!row || row.section === "trash") return null;
  const siblings = row.parent ? (findNode(tree, row.parent)?.children ?? []) : tree[row.section];
  if (key === "up") {
    if (row.index === 0) return null;
    return {
      parent: row.parent ? { item: row.parent } : { section: row.section },
      index: row.index - 1,
    };
  }
  if (key === "down") {
    if (row.index >= siblings.length - 1) return null;
    return {
      parent: row.parent ? { item: row.parent } : { section: row.section },
      index: row.index + 1,
    };
  }
  if (key === "out") {
    const parent = rows.find((r) => r.node.id === row.parent);
    if (!parent) return null;
    return {
      parent: parent.parent ? { item: parent.parent } : { section: parent.section },
      index: parent.index + 1,
    };
  }
  const above = siblings[row.index - 1];
  if (!above || kindOf(above) !== "folder") return null;
  return { parent: { item: above.id }, index: above.children?.length ?? 0 };
}

const SECTION_NAMES = { manuscript: "Manuscript", research: "Research", trash: "Trash" };

const nameOfParent = (tree: BinderDto, parent: ParentDto): string => {
  if ("item" in parent) {
    const node = parent.item ? findNode(tree, parent.item) : null;
    return node ? titleOf(node) : "the Folder";
  }
  return SECTION_NAMES[parent.section];
};

/**
 * What a screen reader hears after a keyboard move: where the Item went, as a place in the list
 * (`Beta moved up. Position 1 of 4 in Manuscript.`). `tree` and `rows` are from before the move.
 */
export function moveAnnouncement(
  tree: BinderDto,
  rows: Row[],
  id: string,
  key: MoveKey,
  target: { parent: ParentDto; index: number },
): string {
  const row = rows.find((r) => r.node.id === id);
  const title = row ? titleOf(row.node) : "Item";
  const into = nameOfParent(tree, target.parent);
  const kids =
    "item" in target.parent
      ? (findNode(tree, target.parent.item ?? "")?.children ?? [])
      : tree[target.parent.section];
  const place = (count: number) => `Position ${target.index + 1} of ${count} in ${into}.`;
  if (key === "up" || key === "down") return `${title} moved ${key}. ${place(kids.length)}`;
  if (key === "in") return `${title} moved into ${into}. ${place(kids.length + 1)}`;
  const from = row
    ? nameOfParent(tree, row.parent ? { item: row.parent } : { section: row.section })
    : "its Folder";
  return `${title} moved out of ${from}. ${place(kids.length + 1)}`;
}

/**
 * What a screen reader hears after a drop: the Item's final place in the list. Inside one parent it
 * says `Beta moved.`; into another parent it says where (`Beta moved into Part 1.`). `tree` and
 * `rows` are from before the move.
 */
export function dropAnnouncement(
  tree: BinderDto,
  rows: Row[],
  id: string,
  target: { parent: ParentDto; index: number },
): string {
  const row = rows.find((r) => r.node.id === id);
  const title = row ? titleOf(row.node) : "Item";
  const into = nameOfParent(tree, target.parent);
  const kids =
    "item" in target.parent
      ? (findNode(tree, target.parent.item ?? "")?.children ?? [])
      : tree[target.parent.section];
  const same =
    !!row &&
    ("item" in target.parent
      ? row.parent === target.parent.item
      : row.parent === null && row.section === target.parent.section);
  const place = `Position ${target.index + 1} of ${same ? kids.length : kids.length + 1} in ${into}.`;
  return same ? `${title} moved. ${place}` : `${title} moved into ${into}. ${place}`;
}

/**
 * How fast to scroll while a drag hovers `edge` pixels from the top or bottom of a scroller:
 * negative scrolls up, positive down, 0 away from the edges. It ramps up toward the edge.
 */
export function edgeScrollSpeed(
  y: number,
  top: number,
  bottom: number,
  edge = 32,
  max = 16,
): number {
  if (y < top + edge) return -Math.ceil(max * Math.min(1, (top + edge - y) / edge));
  if (y > bottom - edge) return Math.ceil(max * Math.min(1, (y - (bottom - edge)) / edge));
  return 0;
}

export const BINDER_MIN = 180;
export const BINDER_MAX = 480;
export const BINDER_DEFAULT = 260;

/** The Binder width kept inside its limits. A missing or odd value gives the default. */
export function clampBinderWidth(width: number | null | undefined): number {
  if (width == null || !Number.isFinite(width)) return BINDER_DEFAULT;
  return Math.min(BINDER_MAX, Math.max(BINDER_MIN, Math.round(width)));
}

/**
 * The Binder path of an Item for the breadcrumb, such as `["Part one", "02 Grinding"]`.
 * Manuscript is the default place and is left out; Research and Trash start with their section name.
 */
export function pathOf(tree: BinderDto, id: string): string[] | null {
  const walk = (nodes: NodeDto[], trail: string[]): string[] | null => {
    for (const node of nodes) {
      const here = [...trail, titleOf(node)];
      if (node.id === id) return here;
      const inner = walk(node.children ?? [], here);
      if (inner) return inner;
    }
    return null;
  };
  return (
    walk(tree.manuscript, []) ?? walk(tree.research, ["Research"]) ?? walk(tree.trash, ["Trash"])
  );
}

/** The first section of a tree holding `id`, so the Trash can be told apart from the rest. */
export function sectionOf(tree: BinderDto, id: string): SectionDto | null {
  for (const section of ["manuscript", "research", "trash"] as const) {
    if (
      findNode({ ...tree, manuscript: [], research: [], trash: [], [section]: tree[section] }, id)
    )
      return section;
  }
  return null;
}

/**
 * Where File > New Document and New Folder put the new Item: inside the selected Folder, after the
 * selected Item in its Folder, or at the end of the Manuscript when nothing outside the Trash is selected.
 */
export function newItemTarget(
  tree: BinderDto,
  selectedId: string | null,
): { parent: ParentDto; index: number | null } {
  const fallback = { parent: { section: "manuscript" } as ParentDto, index: null };
  if (!selectedId) return fallback;
  const section = sectionOf(tree, selectedId);
  const node = findNode(tree, selectedId);
  if (!section || !node || section === "trash") return fallback;
  if (node.children != null) return { parent: { item: node.id }, index: null };
  const locate = (
    nodes: NodeDto[],
    parent: ParentDto,
  ): { parent: ParentDto; index: number } | null => {
    const at = nodes.findIndex((n) => n.id === selectedId);
    if (at >= 0) return { parent, index: at + 1 };
    for (const n of nodes) {
      const inner = n.children ? locate(n.children, { item: n.id }) : null;
      if (inner) return inner;
    }
    return null;
  };
  return locate(tree[section], { section }) ?? fallback;
}
