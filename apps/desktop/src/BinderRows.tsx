import { type DragEvent, type MouseEvent, useRef } from "react";
import type { Row } from "./binderModel";
import { RENAME_MAX_LENGTH, titleOf } from "./binderModel";
import type { SectionDto } from "./bindings";
import { Icon, ItemIcon } from "./Icons";
import "./binder.css";
import "./menu.css";

/** One choice of a Binder menu. */
export type MenuChoice = { label: string; hint?: string; run: () => void };

export type SectionInfo = { id: SectionDto; title: string; icon: "book" | "library" | "trash" };

type SectionRowProps = {
  section: SectionInfo;
  dropping: boolean;
  /** The "+" popup's choices, or null while it is closed. */
  popup: MenuChoice[] | null;
  onContextMenu: (e: MouseEvent) => void;
  onPlus: () => void;
  onDragOver: (e: DragEvent) => void;
  onDrop: () => void;
};

/** A section header: Manuscript, Research or Trash, with its "+" popup. */
export function SectionRow({
  section,
  dropping,
  popup,
  onContextMenu,
  onPlus,
  onDragOver,
  onDrop,
}: SectionRowProps) {
  return (
    <div
      tabIndex={-1}
      className={`brow sec${dropping ? " drop" : ""}`}
      role="treeitem"
      aria-label={section.title}
      aria-selected={false}
      aria-level={1}
      onContextMenu={onContextMenu}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <span className="ic">
        <Icon name={section.icon} />
      </span>
      <span className="bt">{section.title}</span>
      {section.id !== "trash" ? (
        <button
          type="button"
          className="plus"
          aria-label={`New in ${section.title}`}
          aria-haspopup="menu"
          onClick={(e) => {
            e.stopPropagation();
            onPlus();
          }}
        >
          <Icon name="plus" />
        </button>
      ) : null}
      {popup ? (
        <div className="menu" role="menu">
          {popup.map((item) => (
            <button key={item.label} type="button" role="menuitem" onClick={item.run}>
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type RenameFieldProps = {
  draft: string;
  /** Why the draft is not a usable name, or null. */
  problem: string | null;
  onChange: (draft: string) => void;
  onCommit: () => void;
  onCancel: () => void;
};

/**
 * The inline name field of a row being renamed. Enter commits unless there is a problem; Escape
 * cancels. A blur commits, but with a problem it keeps the field open and takes the focus back.
 */
export function RenameField({ draft, problem, onChange, onCommit, onCancel }: RenameFieldProps) {
  const cancelled = useRef(false);
  return (
    <input
      className={`rename${problem ? " bad" : ""}`}
      aria-label="Name"
      aria-invalid={problem != null}
      value={draft}
      maxLength={RENAME_MAX_LENGTH}
      // biome-ignore lint/a11y/noAutofocus: the field exists only because the writer asked to rename
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => {
        if (cancelled.current) return;
        if (!problem) return onCommit();
        const field = e.currentTarget;
        queueMicrotask(() => field.isConnected && field.focus());
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          if (!problem) e.currentTarget.blur();
        } else if (e.key === "Escape") {
          cancelled.current = true;
          onCancel();
        }
      }}
    />
  );
}

type TreeRowProps = {
  row: Row;
  selected: boolean;
  /** A drag would drop into this row. */
  dropInto: boolean;
  /** A drag would drop just before this row. */
  dropBefore: boolean;
  editing: boolean;
  draft: string;
  problem: string | null;
  onSelect: () => void;
  onStartRename: () => void;
  onContextMenu: (e: MouseEvent) => void;
  onToggle: () => void;
  onDragStart: () => void;
  onDragOver: (e: DragEvent) => void;
  onDragEnd: () => void;
  onDrop: () => void;
  onDraft: (draft: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
};

/** One Item row of the tree, with its rename field, its rename problem and its drop line. */
export function TreeRow(p: TreeRowProps) {
  const { row } = p;
  const cls = ["brow", p.selected && "sel", p.dropInto && "drop", row.section === "trash" && "dim"];
  return (
    <div className="trow">
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the tree element handles every key */}
      <div
        tabIndex={-1}
        className={cls.filter(Boolean).join(" ")}
        role="treeitem"
        aria-selected={p.selected}
        aria-level={row.depth + 2}
        aria-expanded={row.kind === "folder" ? row.open : undefined}
        data-kind={row.kind}
        style={{ paddingLeft: 8 + row.depth * 16 }}
        draggable={(!p.editing && row.section !== "trash") || undefined}
        onClick={p.onSelect}
        onDoubleClick={p.onStartRename}
        onContextMenu={p.onContextMenu}
        onDragStart={p.onDragStart}
        onDragOver={p.onDragOver}
        onDragEnd={p.onDragEnd}
        onDrop={p.onDrop}
      >
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: Left and Right on the row do the same */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a mouse shortcut for a key the tree already handles */}
        <span
          className={`chev${row.open ? " open" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            if (row.kind === "folder") p.onToggle();
          }}
        >
          {row.kind === "folder" ? <Icon name="chevron" size={12} /> : null}
        </span>
        <span className="ic">
          <ItemIcon kind={row.kind} open={row.open} />
        </span>
        {p.editing ? (
          <RenameField
            draft={p.draft}
            problem={p.problem}
            onChange={p.onDraft}
            onCommit={p.onCommitRename}
            onCancel={p.onCancelRename}
          />
        ) : (
          <span className="bt">{titleOf(row.node)}</span>
        )}
      </div>
      {p.editing && p.problem ? (
        <div className="hint" role="alert" style={{ left: 36 + row.depth * 16 }}>
          <Icon name="alert" size={12} />
          {p.problem}
        </div>
      ) : null}
      {p.dropBefore ? (
        <div className="dropline" style={{ marginLeft: 36 + row.depth * 16 }} />
      ) : null}
    </div>
  );
}
