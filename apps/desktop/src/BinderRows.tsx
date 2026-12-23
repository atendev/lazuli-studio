import { type DragEvent, type MouseEvent, useRef } from "react";
import type { Row } from "./binderModel";
import { RENAME_MAX_LENGTH, titleOf } from "./binderModel";
import type { SectionDto } from "./bindings";
import { Icon, ItemIcon } from "./Icons";
import "./binder.css";

/** One choice of a Binder menu. */
export type MenuChoice = { label: string; hint?: string; disabled?: boolean; run: () => void };

export type SectionInfo = {
  id: SectionDto;
  title: string;
  icon: "book" | "library" | "trash";
  /** The quiet row shown while the section holds nothing. */
  empty: string;
};

type SectionRowProps = {
  section: SectionInfo;
  dropping: boolean;
  onContextMenu: (e: MouseEvent) => void;
  /** Opens the "+" menu under the button. */
  onPlus: (button: HTMLElement) => void;
  onDragOver: (e: DragEvent) => void;
  onDrop: () => void;
};

/**
 * A section header: Manuscript, Research or Trash, with its "+" popup. Like every drop target of the
 * tree it takes `onDragOver` for `dragenter` too: a move that crosses into another element sends no
 * `dragover`, and a release right after it is lost unless that `dragenter` was cancelled.
 */
export function SectionRow({
  section,
  dropping,
  onContextMenu,
  onPlus,
  onDragOver,
  onDrop,
}: SectionRowProps) {
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: focus stays on the tree (aria-activedescendant), so a press never moves it and a drag can start
    <div
      className={`brow sec${dropping ? " drop" : ""}`}
      role="treeitem"
      aria-label={section.title}
      aria-selected={false}
      aria-level={1}
      onContextMenu={onContextMenu}
      onDragEnter={onDragOver}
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
          data-plus={section.id}
          onClick={(e) => {
            e.stopPropagation();
            onPlus(e.currentTarget);
          }}
        >
          <Icon name="plus" />
        </button>
      ) : null}
    </div>
  );
}

/** Rows indent 16px a level, up to this many levels, so a deep row keeps room for its title. */
const MAX_INDENT_LEVELS = 6;
const indentOf = (depth: number) => Math.min(depth, MAX_INDENT_LEVELS) * 16;

/** The DOM id of an Item row, which the tree names in `aria-activedescendant`. */
export const rowDomId = (id: string) => `binder-row-${id}`;

/** Gives a title the full name as a tooltip only while the row cuts it short. */
function titleIfTruncated(e: MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  if (el.scrollWidth > el.clientWidth) el.title = el.textContent ?? "";
  else el.removeAttribute("title");
}

type EmptyRowProps = {
  text: string;
  onDragOver: (e: DragEvent) => void;
  onDrop: () => void;
};

/** The quiet row of an empty section. It cannot be focused or selected, but accepts a drop. */
export function EmptyRow({ text, onDragOver, onDrop }: EmptyRowProps) {
  return (
    <div
      className="brow empty"
      role="none"
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {text}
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
  /** A drag would drop just after this row. */
  dropAfter: boolean;
  /** This row is the one being dragged. */
  dragging: boolean;
  editing: boolean;
  draft: string;
  problem: string | null;
  onSelect: () => void;
  onStartRename: () => void;
  onContextMenu: (e: MouseEvent) => void;
  onToggle: () => void;
  onDragStart: (e: DragEvent) => void;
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
  const cls = [
    "brow",
    p.selected && "sel",
    p.dropInto && "drop",
    p.dragging && "dragging",
    row.section === "trash" && "dim",
  ];
  return (
    <div className="trow">
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the tree element handles every key */}
      {/* biome-ignore lint/a11y/useFocusableInteractive: focus stays on the tree (aria-activedescendant), so a press never moves it and a drag can start */}
      <div
        id={rowDomId(row.node.id)}
        className={cls.filter(Boolean).join(" ")}
        role="treeitem"
        aria-label={titleOf(row.node)}
        aria-selected={p.selected}
        aria-level={row.depth + 2}
        aria-expanded={row.kind === "folder" ? row.open : undefined}
        data-kind={row.kind}
        style={{ paddingLeft: 8 + indentOf(row.depth) }}
        draggable={(!p.editing && row.section !== "trash") || undefined}
        onClick={p.onSelect}
        onDoubleClick={p.onStartRename}
        onContextMenu={p.onContextMenu}
        onDragStart={p.onDragStart}
        onDragEnter={p.onDragOver}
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
          // biome-ignore lint/a11y/noStaticElementInteractions: the tooltip is a pointer-only extra; the row's aria-label carries the name
          <span className="bt" onMouseEnter={titleIfTruncated}>
            {titleOf(row.node)}
          </span>
        )}
      </div>
      {p.editing && p.problem ? (
        <div className="hint" role="alert" style={{ left: 36 + indentOf(row.depth) }}>
          <Icon name="alert" size={12} />
          {p.problem}
        </div>
      ) : null}
      {p.dropBefore || p.dropAfter ? (
        <div
          className={`dropline ${p.dropBefore ? "before" : "after"}`}
          style={{ left: 36 + indentOf(row.depth) }}
        />
      ) : null}
    </div>
  );
}
