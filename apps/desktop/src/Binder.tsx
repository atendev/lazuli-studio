import type { KeyboardEvent as ReactKey, MouseEvent as ReactMouse } from "react";
import { type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import {
  type Drop,
  dropTarget,
  findNode,
  type Row,
  renameProblem,
  titleOf,
  visibleRows,
} from "./binderModel";
import type { BinderDto, ParentDto, SectionDto } from "./bindings";
import { Icon, ItemIcon } from "./Icons";

/** What the Binder asks of the window around it. Each call throws when the action fails. */
export type BinderApi = {
  create: (parent: ParentDto, index: number | null, kind: "document" | "folder") => Promise<string>;
  rename: (id: string, name: string) => Promise<void>;
  move: (id: string, parent: ParentDto, index: number) => Promise<void>;
  trash: (id: string) => Promise<void>;
  putBack: (id: string) => Promise<void>;
  /** Opens the Empty Trash dialog. */
  emptyTrash: () => Promise<void>;
  /** The shell's flush hook. It rejects when the open Document could not be saved. */
  before: () => Promise<void>;
  onFailure: (error: unknown) => void;
};

type Props = {
  tree: BinderDto;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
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
  items: { label: string; hint?: string; run: () => void }[];
};

const SECTIONS: { id: SectionDto; title: string; icon: "book" | "library" | "trash" }[] = [
  { id: "manuscript", title: "Manuscript", icon: "book" },
  { id: "research", title: "Research", icon: "library" },
  { id: "trash", title: "Trash", icon: "trash" },
];

/** The Binder: Manuscript, Research and Trash as one labelled ARIA tree of icon and title rows. */
export function Binder({ tree, selectedId, onSelect, expanded, onExpanded, api, handle }: Props) {
  const rows = useMemo(() => visibleRows(tree, expanded), [tree, expanded]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [adding, setAdding] = useState<SectionDto | null>(null);
  const [drop, setDrop] = useState<(Drop & { over: string }) | null>(null);
  const dragId = useRef<string | null>(null);
  const selectedRow = useRef<Row | undefined>(undefined);
  selectedRow.current = rows.find((r) => r.node.id === selectedId);

  useEffect(() => {
    if (!menu && !adding) return;
    const close = () => {
      setMenu(null);
      setAdding(null);
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("blur", close);
    window.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("blur", close);
      window.removeEventListener("keydown", onEscape);
    };
  }, [menu, adding]);

  /** Runs one action: the flush hook first, and nothing happens when it rejects. */
  async function act(run: () => Promise<unknown>) {
    try {
      await api.before();
      await run();
    } catch (error) {
      api.onFailure(error);
    }
  }

  const siblingsOf = (row: Row) =>
    row.parent ? (findNode(tree, row.parent)?.children ?? []) : tree[row.section];
  const hint = (() => {
    const row = rows.find((r) => r.node.id === renaming);
    return row && draft !== titleOf(row.node)
      ? renameProblem(siblingsOf(row), row.node.id, draft)
      : null;
  })();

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
    void act(() => api.rename(row.node.id, name));
  }

  async function add(parent: ParentDto, kind: "document" | "folder", index: number | null = null) {
    await act(async () => {
      const id = await api.create(parent, index, kind);
      if ("item" in parent && parent.item) onExpanded(new Set(expanded).add(parent.item));
      onSelect(id);
    });
  }

  function toggle(row: Row) {
    const next = new Set(expanded);
    if (next.has(row.node.id)) next.delete(row.node.id);
    else next.add(row.node.id);
    onExpanded(next);
  }

  function menuFor(row: Row, e: ReactMouse): MenuState {
    const at = { x: e.clientX, y: e.clientY };
    if (row.section === "trash") {
      return {
        ...at,
        items: row.parent
          ? []
          : [{ label: "Put Back", run: () => void act(() => api.putBack(row.node.id)) }],
      };
    }
    const items = [
      { label: "Rename", hint: "F2", run: () => startRename(row) },
      { label: "Move to Trash", hint: "Delete", run: () => void act(() => api.trash(row.node.id)) },
    ];
    if (row.kind === "folder") {
      const parent = { item: row.node.id };
      return {
        ...at,
        items: [
          { label: "New Document", run: () => void add(parent, "document") },
          { label: "New Folder", run: () => void add(parent, "folder") },
          ...items,
        ],
      };
    }
    return { ...at, items };
  }

  function onKey(e: ReactKey<HTMLDivElement>) {
    const at = rows.findIndex((r) => r.node.id === selectedId);
    const row = rows[at];
    if (renaming) return;
    const go = (i: number) => rows[i] && onSelect(rows[i].node.id);
    if (e.key === "ArrowDown") go(at < 0 ? 0 : at + 1);
    else if (e.key === "ArrowUp") go(at < 0 ? 0 : at - 1);
    else if (e.key === "ArrowRight" && row?.kind === "folder" && !row.open) toggle(row);
    else if (e.key === "ArrowLeft" && row?.kind === "folder" && row.open) toggle(row);
    else if ((e.key === "Enter" || e.key === "F2") && row) startRename(row);
    else if (e.key === "Delete" && row && row.section !== "trash")
      void act(() => api.trash(row.node.id));
    else return;
    e.preventDefault();
  }

  function onDragOver(e: React.DragEvent, row: Row) {
    if (!dragId.current) return;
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

  function onDrop() {
    const id = dragId.current;
    const target = drop;
    dragId.current = null;
    setDrop(null);
    if (!id || !target) return;
    // The core has no move into the Trash section: dropping there trashes the Item.
    if ("section" in target.parent && target.parent.section === "trash")
      void act(() => api.trash(id));
    else void act(() => api.move(id, target.parent, target.index));
  }

  return (
    <div className="tree" role="tree" aria-label="Binder" tabIndex={0} onKeyDown={onKey}>
      {SECTIONS.map((s) => (
        // biome-ignore lint/a11y/useSemanticElements: an ARIA tree groups its rows with role=group
        <div key={s.id} role="group" aria-label={s.title}>
          <div
            tabIndex={-1}
            className={`brow sec${drop?.over === s.id ? " drop" : ""}`}
            role="treeitem"
            aria-label={s.title}
            aria-selected={false}
            aria-level={1}
            onContextMenu={(e) => {
              e.preventDefault();
              if (s.id === "trash")
                setMenu({
                  x: e.clientX,
                  y: e.clientY,
                  items: [{ label: "Empty Trash…", run: () => void act(() => api.emptyTrash()) }],
                });
              else
                setMenu({
                  x: e.clientX,
                  y: e.clientY,
                  items: [
                    { label: "New Document", run: () => void add({ section: s.id }, "document") },
                    { label: "New Folder", run: () => void add({ section: s.id }, "folder") },
                  ],
                });
            }}
            onDragOver={(e) => {
              if (dragId.current) {
                e.preventDefault();
                setDrop({
                  parent: { section: s.id },
                  index: tree[s.id].length,
                  into: null,
                  before: null,
                  over: s.id,
                });
              }
            }}
            onDrop={onDrop}
          >
            <span className="ic">
              <Icon name={s.icon} />
            </span>
            <span className="bt">{s.title}</span>
            {s.id !== "trash" ? (
              <button
                type="button"
                className="plus"
                aria-label={`New in ${s.title}`}
                aria-haspopup="menu"
                onClick={(e) => {
                  e.stopPropagation();
                  setAdding(adding === s.id ? null : s.id);
                }}
              >
                <Icon name="plus" />
              </button>
            ) : null}
            {adding === s.id ? (
              <div className="menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAdding(null);
                    void add({ section: s.id }, "document", 0);
                  }}
                >
                  New Document
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAdding(null);
                    void add({ section: s.id }, "folder", 0);
                  }}
                >
                  New Folder
                </button>
              </div>
            ) : null}
          </div>
          {rows
            .filter((r) => r.section === s.id)
            .map((row) => {
              const id = row.node.id;
              const editing = renaming === id;
              return (
                <div key={id}>
                  {/* biome-ignore lint/a11y/useKeyWithClickEvents: the tree element handles every key */}
                  <div
                    tabIndex={-1}
                    className={`brow${selectedId === id ? " sel" : ""}${drop?.into === id ? " drop" : ""}${row.section === "trash" ? " dim" : ""}`}
                    role="treeitem"
                    aria-selected={selectedId === id}
                    aria-level={row.depth + 2}
                    aria-expanded={row.kind === "folder" ? row.open : undefined}
                    data-kind={row.kind}
                    style={{ paddingLeft: 8 + row.depth * 16 }}
                    draggable={(!editing && row.section !== "trash") || undefined}
                    onClick={() => onSelect(id)}
                    onDoubleClick={() => startRename(row)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onSelect(id);
                      setMenu(menuFor(row, e));
                    }}
                    onDragStart={() => {
                      dragId.current = id;
                    }}
                    onDragOver={(e) => onDragOver(e, row)}
                    onDragEnd={() => {
                      dragId.current = null;
                      setDrop(null);
                    }}
                    onDrop={onDrop}
                  >
                    {/* biome-ignore lint/a11y/useKeyWithClickEvents: Left and Right on the row do the same */}
                    {/* biome-ignore lint/a11y/noStaticElementInteractions: a mouse shortcut for a key the tree already handles */}
                    <span
                      className={`chev${row.open ? " open" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (row.kind === "folder") toggle(row);
                      }}
                    >
                      {row.kind === "folder" ? <Icon name="chevron" size={12} /> : null}
                    </span>
                    <span className="ic">
                      <ItemIcon kind={row.kind} open={row.open} />
                    </span>
                    {editing ? (
                      <input
                        className={`rename${hint ? " bad" : ""}`}
                        aria-label="Name"
                        aria-invalid={hint != null}
                        value={draft}
                        // biome-ignore lint/a11y/noAutofocus: the field exists only because the writer asked to rename
                        autoFocus
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => commitRename(row)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") {
                            if (!hint) e.currentTarget.blur();
                          } else if (e.key === "Escape") {
                            setDraft(titleOf(row.node));
                            setRenaming(null);
                          }
                        }}
                      />
                    ) : (
                      <span className="bt">{titleOf(row.node)}</span>
                    )}
                  </div>
                  {editing && hint ? (
                    <div className="hint" role="alert" style={{ paddingLeft: 36 + row.depth * 16 }}>
                      <Icon name="alert" size={12} />
                      {hint}
                    </div>
                  ) : null}
                  {drop?.before === id ? (
                    <div className="dropline" style={{ marginLeft: 36 + row.depth * 16 }} />
                  ) : null}
                </div>
              );
            })}
        </div>
      ))}
      {menu && menu.items.length > 0 ? (
        <div className="menu ctx" role="menu" style={{ left: menu.x, top: menu.y }}>
          {menu.items.map((item) => (
            <button key={item.label} type="button" role="menuitem" onClick={item.run}>
              {item.label}
              {item.hint ? <kbd>{item.hint}</kbd> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
