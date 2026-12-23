import type { KeyboardEvent as ReactKey, MouseEvent as ReactMouse } from "react";
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  EmptyRow,
  type MenuChoice,
  rowDomId,
  type SectionInfo,
  SectionRow,
  TreeRow,
} from "./BinderRows";
import { createAndReveal, guarded } from "./binderFlow";
import {
  type Drop,
  dropAnnouncement,
  dropTarget,
  edgeScrollSpeed,
  findNode,
  keyboardMove,
  type MoveKey,
  moveAnnouncement,
  type Row,
  renameProblem,
  titleOf,
  visibleRows,
} from "./binderModel";
import type { BinderDto, ParentDto, SectionDto } from "./bindings";
import { ContextMenu } from "./ContextMenu";
import "./binder.css";

const TRASH_FAILED = "Couldn’t move to the Trash";
const PUT_BACK_FAILED = "Couldn’t put the Item back";
const REMOVE_FAILED = "Couldn’t remove the Item";
const MOVE_FAILED = "Couldn’t move the Item";

/** What the Binder asks of the window around it. Each call throws when the action fails. */
export type BinderApi = {
  create: (parent: ParentDto, index: number | null, kind: "document" | "folder") => Promise<string>;
  rename: (id: string, name: string) => Promise<unknown>;
  move: (id: string, parent: ParentDto, index: number) => Promise<unknown>;
  trash: (id: string) => Promise<unknown>;
  putBack: (id: string) => Promise<unknown>;
  /** Called after an Item is moved to the Trash, so the window can offer to undo it. */
  trashed?: (id: string, title: string) => void;
  /** Opens the Empty Trash dialog. */
  emptyTrash: () => Promise<void>;
  /** Opens the dialog that asks before removing one top-level Trash row for good. */
  removeFromTrash: (id: string, title: string) => Promise<void>;
  /** The shell's flush hook. It rejects when the open Document could not be saved. */
  before: () => Promise<void>;
  onFailure: (error: unknown, action?: string) => void;
};

type Props = {
  tree: BinderDto;
  selectedId: string | null;
  /** `via` is "key" when a Binder key made the selection (the editor leaves the focus on the tree) and "click" for a plain click on a row. */
  onSelect: (id: string | null, via?: "key" | "click") => void;
  /** Enter on a Document row outside the Trash: the writer wants to type in it. */
  onWrite: () => void;
  expanded: ReadonlySet<string>;
  onExpanded: (next: Set<string>) => void;
  api: BinderApi;
  handle?: Ref<BinderHandle>;
};

/** What the menu can ask of the Binder. */
export type BinderHandle = {
  /** Starts renaming the selected row. */
  rename: () => void;
};

type MenuState = {
  x: number;
  y: number;
  items: MenuChoice[];
  keyboard: boolean;
  /** Counts the menus opened, so a menu reopened at the same point starts fresh. */
  seq: number;
  /** The "+" button's section: the menu hangs under that button and returns the focus to it. */
  plus?: SectionDto;
};

const TYPEAHEAD_MS = 700;
/** How long a drag rests over a closed Folder before it springs open. */
const SPRING_OPEN_MS = 600;

const MOVE_KEYS: Record<string, MoveKey> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "out",
  ArrowRight: "in",
};

/** The nearest ancestor that scrolls, which a drag near its edge scrolls. */
function scrollerOf(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === "auto" || overflow === "scroll") return node;
  }
  return null;
}

const isTypeahead = (e: ReactKey<HTMLDivElement>) =>
  e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey;

type Point = { x: number; y: number };
/** Where a drop would land, and the row or section the pointer is over. */
type DropMark = Drop & { over: string };

const SECTIONS: SectionInfo[] = [
  { id: "manuscript", title: "Manuscript", icon: "book", empty: "Nothing here yet" },
  { id: "research", title: "Research", icon: "library", empty: "Nothing here yet" },
  { id: "trash", title: "Trash", icon: "trash", empty: "Trash is empty" },
];

/** The Binder: Manuscript, Research and Trash as one labelled ARIA tree of icon and title rows. */
export function Binder({
  tree,
  selectedId,
  onSelect,
  onWrite,
  expanded,
  onExpanded,
  api,
  handle,
}: Props) {
  const rows = useMemo(() => visibleRows(tree, expanded), [tree, expanded]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState<MenuState | null>(null);
  const menuSeq = useRef(0);
  const openMenu = (next: Omit<MenuState, "seq">) => setMenu({ ...next, seq: ++menuSeq.current });
  const [announcement, setAnnouncement] = useState("");
  const [drop, drawDrop] = useState<DropMark | null>(null);
  // The writer can let go before React draws the last move, so onDrop reads the target from here.
  const dropNow = useRef<DropMark | null>(null);
  const setDrop = (next: DropMark | null) => {
    dropNow.current = next;
    drawDrop(next);
  };
  const dragId = useRef<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const scrollSpeed = useRef(0);
  const expandedNow = useRef(expanded);
  expandedNow.current = expanded;
  const onExpandedNow = useRef(onExpanded);
  onExpandedNow.current = onExpanded;
  const selectedRow = useRef<Row | undefined>(undefined);
  selectedRow.current = rows.find((r) => r.node.id === selectedId);

  const treeEl = useRef<HTMLDivElement>(null);
  const plusOf = useRef<SectionDto | undefined>(undefined);
  plusOf.current = menu?.plus;

  const closeMenu = useCallback((restore: boolean) => {
    const plus = plusOf.current;
    setMenu(null);
    if (!restore) return;
    const button = plus && treeEl.current?.querySelector<HTMLElement>(`[data-plus="${plus}"]`);
    (button || treeEl.current)?.focus();
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = () => closeMenu(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menu, closeMenu]);

  const springFolder = drop?.into ?? null;
  useEffect(() => {
    if (!springFolder || expandedNow.current.has(springFolder)) return;
    const timer = setTimeout(
      () => onExpandedNow.current(new Set(expandedNow.current).add(springFolder)),
      SPRING_OPEN_MS,
    );
    return () => clearTimeout(timer);
  }, [springFolder]);

  useEffect(() => {
    if (!dragging) return;
    const scroller = scrollerOf(treeEl.current);
    let frame = requestAnimationFrame(function step() {
      if (scroller && scrollSpeed.current) scroller.scrollTop += scrollSpeed.current;
      frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      scrollSpeed.current = 0;
    };
  }, [dragging]);

  const act = (run: () => Promise<unknown>, action: string) => guarded(api, run, action);

  const siblingsOf = (row: Row) =>
    row.parent ? (findNode(tree, row.parent)?.children ?? []) : tree[row.section];
  const renamingRow = rows.find((r) => r.node.id === renaming);
  const hint =
    renamingRow && draft !== titleOf(renamingRow.node)
      ? renameProblem(siblingsOf(renamingRow), renamingRow.node.id, draft)
      : null;

  function startRename(row: Row) {
    if (row.section === "trash") return;
    setRenaming(row.node.id);
    setDraft(titleOf(row.node));
  }

  useImperativeHandle(handle, () => ({
    rename: () => {
      if (selectedRow.current) startRename(selectedRow.current);
    },
  }));

  function commitRename(row: Row) {
    const name = draft.trim();
    setRenaming(null);
    if (name === titleOf(row.node) || renameProblem(siblingsOf(row), row.node.id, name)) return;
    void act(() => api.rename(row.node.id, name), "Couldn’t rename the Item");
  }

  async function add(parent: ParentDto, kind: "document" | "folder", index: number | null = null) {
    await act(
      () =>
        createAndReveal(
          api.create,
          { expand: (folder) => onExpanded(new Set(expanded).add(folder)), select: onSelect },
          parent,
          kind,
          index,
        ),
      kind === "folder" ? "Couldn’t create the Folder" : "Couldn’t create the Document",
    );
  }

  /** The New Document and New Folder choices that put an Item at `index` of `parent`. */
  const newItemMenu = (parent: ParentDto, index: number | null): MenuChoice[] => [
    { label: "New Document", run: () => void add(parent, "document", index) },
    { label: "New Folder", run: () => void add(parent, "folder", index) },
  ];

  function toggle(row: Row) {
    const next = new Set(expanded);
    if (next.has(row.node.id)) next.delete(row.node.id);
    else next.add(row.node.id);
    onExpanded(next);
  }

  function trash(id: string) {
    const node = findNode(tree, id);
    const title = node ? titleOf(node) : "Item";
    void act(async () => {
      await api.trash(id);
      api.trashed?.(id, title);
    }, TRASH_FAILED);
  }

  function putBack(row: Row) {
    void act(() => api.putBack(row.node.id), PUT_BACK_FAILED);
  }

  function menuFor(row: Row, at: Point, keyboard: boolean): Omit<MenuState, "seq"> {
    if (row.section === "trash") {
      const nested = Boolean(row.parent);
      return {
        ...at,
        keyboard,
        items: [
          {
            label: nested ? "Put Back (inside a trashed folder)" : "Put Back",
            hint: nested ? undefined : "Backspace",
            disabled: nested,
            run: () => putBack(row),
          },
        ],
      };
    }
    const items = [
      { label: "Rename", hint: "F2", run: () => startRename(row) },
      {
        label: "Move to Trash",
        hint: "Delete",
        run: () => trash(row.node.id),
      },
    ];
    if (row.kind === "folder")
      return { ...at, keyboard, items: [...newItemMenu({ item: row.node.id }, null), ...items] };
    return { ...at, keyboard, items };
  }

  function sectionMenu(section: SectionDto, e: ReactMouse) {
    e.preventDefault();
    const items =
      section === "trash"
        ? [
            {
              label: "Empty Trash…",
              disabled: tree.trash.length === 0,
              run: () => void act(() => api.emptyTrash(), "Couldn’t empty the Trash"),
            },
          ]
        : newItemMenu({ section }, null);
    openMenu({ x: e.clientX, y: e.clientY, items, keyboard: false });
  }

  function plusMenu(section: SectionDto, button: HTMLElement) {
    if (menu?.plus === section) return closeMenu(false);
    const box = button.getBoundingClientRect();
    openMenu({
      x: box.right,
      y: box.bottom + 2,
      items: newItemMenu({ section }, 0),
      keyboard: button.matches(":focus-visible"),
      plus: section,
    });
  }

  function openMenuFromKey(row: Row) {
    const box = treeEl.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.getBoundingClientRect();
    if (!box) return;
    openMenu(menuFor(row, { x: box.left + 24, y: box.bottom }, true));
  }

  const typed = useRef({ text: "", at: 0 });
  /** Jumps to the next row whose title starts with the letters typed in quick succession. */
  function typeahead(key: string, from: number) {
    const now = Date.now();
    const prev = typed.current;
    const text = now - prev.at > TYPEAHEAD_MS ? key : prev.text + key;
    typed.current = { text, at: now };
    const repeated = [...text].every((c) => c === key);
    const lower = (repeated ? key : text).toLowerCase();
    const start = repeated ? from + 1 : Math.max(from, 0);
    const order = [...rows.slice(start), ...rows.slice(0, start)];
    const hit = order.find((r) => titleOf(r.node).toLowerCase().startsWith(lower));
    if (hit) onSelect(hit.node.id, "key");
  }

  function onKey(e: ReactKey<HTMLDivElement>) {
    if (e.target instanceof Element && e.target.closest('[role="menu"], .plus')) return;
    const at = rows.findIndex((r) => r.node.id === selectedId);
    const row = rows[at];
    if (renaming) return;
    const go = (i: number) => rows[i] && onSelect(rows[i].node.id, "key");
    const parentAt = rows.findIndex((r) => r.node.id === row?.parent);
    const moveKey = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && MOVE_KEYS[e.key];
    if (moveKey) {
      const target = row && keyboardMove(tree, rows, row.node.id, moveKey);
      if (row && target) {
        if ("item" in target.parent && target.parent.item)
          onExpanded(new Set(expanded).add(target.parent.item));
        const said = moveAnnouncement(tree, rows, row.node.id, moveKey, target);
        void act(async () => {
          await api.move(row.node.id, target.parent, target.index);
          setAnnouncement(said);
        }, MOVE_FAILED);
      }
    } else if (e.key === "ArrowDown") go(at < 0 ? 0 : at + 1);
    else if (e.key === "ArrowUp") go(at < 0 ? 0 : at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(rows.length - 1);
    else if (e.key === "ArrowRight" && row?.kind === "folder" && !row.open) toggle(row);
    else if (e.key === "ArrowRight" && row?.kind === "folder" && row.open) go(at + 1);
    else if (e.key === "ArrowLeft" && row?.kind === "folder" && row.open) toggle(row);
    else if (e.key === "ArrowLeft" && row?.parent) go(parentAt);
    else if (e.key === "Enter" && row?.kind === "folder") toggle(row);
    else if (e.key === "Enter" && row?.section === "trash") onSelect(row.node.id, "key");
    else if (e.key === "Enter" && row) onWrite();
    else if (e.key === "F2" && row) startRename(row);
    else if ((e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) && row)
      openMenuFromKey(row);
    else if (e.key === "Delete" && row && row.section !== "trash") trash(row.node.id);
    else if (e.key === "Delete" && row && !row.parent)
      void act(() => api.removeFromTrash(row.node.id, titleOf(row.node)), REMOVE_FAILED);
    else if (e.key === "Delete" && row) return e.preventDefault();
    else if (e.key === "Backspace" && row?.section === "trash" && !row.parent) putBack(row);
    else if (isTypeahead(e)) typeahead(e.key, at);
    else return;
    e.preventDefault();
  }

  function onDragOver(e: React.DragEvent, row: Row) {
    if (!dragId.current) return;
    e.dataTransfer.dropEffect = "move";
    if (row.section === "trash") {
      e.preventDefault();
      setDrop({ parent: { section: "trash" }, index: 0, into: null, before: null, over: "trash" });
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    const target = dropTarget(
      tree,
      rows,
      dragId.current,
      row.node.id,
      (e.clientY - box.top) / Math.max(box.height, 1),
    );
    if (!target) return;
    e.preventDefault();
    setDrop({ ...target, over: row.node.id });
  }

  function onSectionDragOver(e: React.DragEvent, section: SectionDto) {
    if (!dragId.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDrop({
      parent: { section },
      index: tree[section].length,
      into: null,
      before: null,
      over: section,
    });
  }

  function endDrag() {
    dragId.current = null;
    setDragging(null);
    setDrop(null);
  }

  /** Scrolls the Binder while a drag hovers near its top or bottom edge. */
  function onTreeDragOver(e: React.DragEvent) {
    const scroller = scrollerOf(treeEl.current);
    if (!dragId.current || !scroller) return;
    const box = scroller.getBoundingClientRect();
    scrollSpeed.current = edgeScrollSpeed(e.clientY, box.top, box.bottom);
  }

  /** Clears the drop mark when the drag leaves the Binder, instead of waiting for the drag to end. */
  function onTreeDragLeave(e: React.DragEvent) {
    if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX > box.left &&
      e.clientX < box.right &&
      e.clientY > box.top &&
      e.clientY < box.bottom;
    if (!e.relatedTarget && inside) return;
    scrollSpeed.current = 0;
    setDrop(null);
  }

  function onDrop() {
    const id = dragId.current;
    const target = dropNow.current;
    endDrag();
    if (!id || !target) return;
    // The core has no move into the Trash section: dropping there trashes the Item.
    if ("section" in target.parent && target.parent.section === "trash") {
      trash(id);
      return;
    }
    const said = dropAnnouncement(tree, rows, id, target);
    void act(async () => {
      await api.move(id, target.parent, target.index);
      setAnnouncement(said);
    }, MOVE_FAILED);
  }

  return (
    <>
      <div
        ref={treeEl}
        className="tree"
        role="tree"
        aria-label="Binder"
        tabIndex={0}
        aria-activedescendant={selectedId && selectedRow.current ? rowDomId(selectedId) : undefined}
        onKeyDown={onKey}
        onDragOver={onTreeDragOver}
        onDragLeave={onTreeDragLeave}
      >
        {SECTIONS.map((s) => (
          // biome-ignore lint/a11y/useSemanticElements: an ARIA tree groups its rows with role=group
          <div key={s.id} role="group" aria-label={s.title}>
            <SectionRow
              section={s}
              dropping={drop?.over === s.id}
              onContextMenu={(e) => sectionMenu(s.id, e)}
              onPlus={(button) => plusMenu(s.id, button)}
              onDragOver={(e) => onSectionDragOver(e, s.id)}
              onDrop={onDrop}
            />
            {tree[s.id].length === 0 ? (
              <EmptyRow
                text={s.empty}
                onDragOver={(e) => onSectionDragOver(e, s.id)}
                onDrop={onDrop}
              />
            ) : null}
            {rows
              .filter((r) => r.section === s.id)
              .map((row) => {
                const id = row.node.id;
                return (
                  <TreeRow
                    key={id}
                    row={row}
                    selected={selectedId === id}
                    dropInto={drop?.into === id}
                    dropBefore={drop?.before === id}
                    dropAfter={drop?.over === id && !drop.into && !drop.before}
                    dragging={dragging === id}
                    editing={renaming === id}
                    draft={draft}
                    problem={hint}
                    onSelect={() => onSelect(id, "click")}
                    onStartRename={() => startRename(row)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onSelect(id);
                      openMenu(menuFor(row, { x: e.clientX, y: e.clientY }, false));
                    }}
                    onToggle={() => toggle(row)}
                    onDragStart={(e) => {
                      dragId.current = id;
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", titleOf(row.node));
                      setTimeout(() => dragId.current === id && setDragging(id));
                    }}
                    onDragOver={(e) => onDragOver(e, row)}
                    onDragEnd={endDrag}
                    onDrop={onDrop}
                    onDraft={setDraft}
                    onCommitRename={() => commitRename(row)}
                    onCancelRename={() => {
                      setDraft(titleOf(row.node));
                      setRenaming(null);
                    }}
                  />
                );
              })}
          </div>
        ))}
        {menu ? (
          <ContextMenu
            key={menu.seq}
            x={menu.x}
            y={menu.y}
            items={menu.items}
            keyboard={menu.keyboard}
            alignEnd={menu.plus !== undefined}
            onClose={closeMenu}
          />
        ) : null}
      </div>
      <div className="binder-status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </>
  );
}
