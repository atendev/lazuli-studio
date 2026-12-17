import type { KeyboardEvent as ReactKey, MouseEvent as ReactMouse } from "react";
import { type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { type MenuChoice, type SectionInfo, SectionRow, TreeRow } from "./BinderRows";
import { createAndReveal, guarded } from "./binderFlow";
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
import "./binder.css";
import "./menu.css";

/** What the Binder asks of the window around it. Each call throws when the action fails. */
export type BinderApi = {
  create: (parent: ParentDto, index: number | null, kind: "document" | "folder") => Promise<string>;
  rename: (id: string, name: string) => Promise<unknown>;
  move: (id: string, parent: ParentDto, index: number) => Promise<unknown>;
  trash: (id: string) => Promise<unknown>;
  putBack: (id: string) => Promise<unknown>;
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

type MenuState = { x: number; y: number; items: MenuChoice[] };

const SECTIONS: SectionInfo[] = [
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

  const act = (run: () => Promise<unknown>) => guarded(api, run);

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
    void act(() => api.rename(row.node.id, name));
  }

  async function add(parent: ParentDto, kind: "document" | "folder", index: number | null = null) {
    await act(() =>
      createAndReveal(
        api.create,
        { expand: (folder) => onExpanded(new Set(expanded).add(folder)), select: onSelect },
        parent,
        kind,
        index,
      ),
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
    if (row.kind === "folder")
      return { ...at, items: [...newItemMenu({ item: row.node.id }, null), ...items] };
    return { ...at, items };
  }

  function sectionMenu(section: SectionDto, e: ReactMouse) {
    e.preventDefault();
    const items =
      section === "trash"
        ? [{ label: "Empty Trash…", run: () => void act(() => api.emptyTrash()) }]
        : newItemMenu({ section }, null);
    setMenu({ x: e.clientX, y: e.clientY, items });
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
          <SectionRow
            section={s}
            dropping={drop?.over === s.id}
            popup={
              adding === s.id
                ? newItemMenu({ section: s.id }, 0).map((item) => ({
                    ...item,
                    run: () => {
                      setAdding(null);
                      item.run();
                    },
                  }))
                : null
            }
            onContextMenu={(e) => sectionMenu(s.id, e)}
            onPlus={() => setAdding(adding === s.id ? null : s.id)}
            onDragOver={(e) => {
              if (!dragId.current) return;
              e.preventDefault();
              setDrop({
                parent: { section: s.id },
                index: tree[s.id].length,
                into: null,
                before: null,
                over: s.id,
              });
            }}
            onDrop={onDrop}
          />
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
                  editing={renaming === id}
                  draft={draft}
                  problem={hint}
                  onSelect={() => onSelect(id)}
                  onStartRename={() => startRename(row)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onSelect(id);
                    setMenu(menuFor(row, e));
                  }}
                  onToggle={() => toggle(row)}
                  onDragStart={() => {
                    dragId.current = id;
                  }}
                  onDragOver={(e) => onDragOver(e, row)}
                  onDragEnd={() => {
                    dragId.current = null;
                    setDrop(null);
                  }}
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
