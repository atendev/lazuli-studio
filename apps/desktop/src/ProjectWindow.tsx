import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Binder, type BinderApi } from "./Binder";
import { BINDER_MAX, BINDER_MIN, clampBinderWidth, findNode, folderIds } from "./binderModel";
import { type BinderDto, commands, events, type ProjectViewDto } from "./bindings";
import { useEvent } from "./hooks";

type Props = {
  view: ProjectViewDto;
  binderHidden: boolean;
  /** Called before every rename, move and trash. It rejects when the open Document could not be saved. */
  beforeBinderAction?: () => Promise<void>;
  onFailure?: (error: unknown) => void;
};

const noop = () => Promise.resolve();

/** The app window: Binder column, breadcrumb strip, editor area and status bar. */
export function ProjectWindow({ view, binderHidden, beforeBinderAction = noop, onFailure }: Props) {
  const [tree, setTree] = useState<BinderDto>(view.tree);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(view.restore?.expanded ?? []),
  );
  const [width, setWidth] = useState(() => clampBinderWidth(view.restore?.binderWidth));
  const hold = useRef({ beforeBinderAction, onFailure });
  hold.current = { beforeBinderAction, onFailure };

  useEffect(() => {
    setTree(view.tree);
  }, [view.tree]);

  useEvent(events.binderChanged, ({ tree: next }) => {
    setTree(next);
    setSelectedId((current) => (current && findNode(next, current) ? current : null));
    setExpanded((current) => {
      const live = new Set(folderIds(next));
      const kept = [...current].filter((id) => live.has(id));
      return kept.length === current.size ? current : new Set(kept);
    });
  });

  const saveState = useCallback((patch: Parameters<typeof commands.restoreStateSet>[0]) => {
    commands.restoreStateSet(patch).catch(() => {});
  }, []);

  const api = useMemo<BinderApi>(
    () => ({
      create: async (parent, index, kind) =>
        (await commands.itemCreate(parent, index, kind, null)).id,
      rename: async (id, name) => {
        await commands.itemRename(id, name);
      },
      move: async (id, parent, index) => {
        await commands.itemMove(id, parent, index);
      },
      trash: async (id) => {
        await commands.itemTrash(id);
      },
      putBack: async (id) => {
        await commands.itemPutBack(id);
      },
      emptyTrash: async () => {
        await commands.trashEmptyAsk();
      },
      before: () => hold.current.beforeBinderAction(),
      onFailure: (error) => hold.current.onFailure?.(error),
    }),
    [],
  );

  function resizeBy(next: number, save: boolean) {
    const clamped = clampBinderWidth(next);
    setWidth(clamped);
    if (save) saveState({ binderWidth: clamped });
  }

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const left = event.currentTarget.parentElement?.getBoundingClientRect().left ?? 0;
    let last = width;
    const move = (e: PointerEvent) => {
      last = clampBinderWidth(e.clientX - left);
      setWidth(last);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      saveState({ binderWidth: last });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  return (
    <div className="window" data-project={view.name}>
      <div className="shell">
        {binderHidden ? null : (
          <aside
            className="binder"
            aria-label="Binder"
            style={{ ["--binder-w" as string]: `${width}px` }}
          >
            <Binder
              tree={tree}
              selectedId={selectedId}
              onSelect={setSelectedId}
              expanded={expanded}
              onExpanded={(next) => {
                setExpanded(next);
                saveState({ expanded: [...next] });
              }}
              api={api}
            />
            {/* biome-ignore lint/a11y/useSemanticElements: a draggable splitter, not a thematic break */}
            <div
              className="grip"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize Binder"
              aria-valuemin={BINDER_MIN}
              aria-valuemax={BINDER_MAX}
              aria-valuenow={width}
              tabIndex={0}
              onPointerDown={startDrag}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") resizeBy(width - 16, true);
                else if (e.key === "ArrowRight") resizeBy(width + 16, true);
                else return;
                e.preventDefault();
              }}
            />
          </aside>
        )}
        <main className="editor">
          <div className="crumb">
            <span className="ph-note">No Document open</span>
          </div>
          <div className="pane">
            <p className="empty">Select a Document in the Binder to start writing.</p>
          </div>
        </main>
      </div>
      <footer className="status">
        <span>0 words</span>
        <span>Saved</span>
      </footer>
    </div>
  );
}
