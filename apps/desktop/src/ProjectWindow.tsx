import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Binder, type BinderApi } from "./Binder";
import {
  BINDER_MAX,
  BINDER_MIN,
  clampBinderWidth,
  findNode,
  folderIds,
  kindOf,
  pathOf,
  titleOf,
} from "./binderModel";
import { type BinderDto, commands, events, type NodeDto, type ProjectViewDto } from "./bindings";
import { EditorPane, type EmptyKind, EmptyState, SAVE_LABEL } from "./EditorPane";
import { EditorController } from "./editorController";
import { useFocusMode } from "./focusMode";
import { useEvent } from "./hooks";
import { projectLinks } from "./livePreview/projectLinks";
import { ancestorFolderIds, createProjectLinks } from "./livePreview/windowLinks";
import { chooseSavePath } from "./native";
import { MissingDocument, OutsideChangeLayer, useOutsideEvents } from "./OutsideChangeDialog";
import { restoredDocument, useRestoreState, ViewportTracker } from "./restoreState";
import { SaveFailedLayer, useFailureEvents } from "./SaveFailedDialog";

/** Save states the link message never hides. */
const SAVE_PROBLEMS: ReadonlySet<string> = new Set(["failed", "conflict"]);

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
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    restoredDocument(view.restore, view.tree),
  );
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(view.restore?.expanded ?? []),
  );
  const [width, setWidth] = useState(() => clampBinderWidth(view.restore?.binderWidth));
  const hold = useRef({ beforeBinderAction, onFailure });
  hold.current = { beforeBinderAction, onFailure };
  const [tracker] = useState(() => new ViewportTracker());
  const [links] = useState(() => createProjectLinks(view.path));
  const [linkNote, setLinkNote] = useState<string | null>(null);
  const [controller] = useState(
    () =>
      new EditorController(
        {
          open: (id) => commands.documentOpen(id),
          save: (id, base, text) => commands.documentSave(id, base, text),
          close: () => commands.documentClose(),
          resolve: (id, disk, mine, choice) => commands.documentResolve(id, disk, mine, choice),
          recreate: (id) => commands.documentRecreate(id),
          snapshot: (id, text, reason) => commands.snapshotWrite(id, text, reason),
        },
        [tracker.extension, projectLinks(links)],
        {
          chooseSavePath: (name) => chooseSavePath("Save a copy", name),
          saveCopy: (text, dest) => commands.saveCopy(text, dest),
          closeWindow: () => commands.projectClose(),
        },
      ),
  );
  const editor = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  /** The Document whose file the editor refused to show as text. */
  const [notText, setNotText] = useState<string | null>(null);
  const selection = useRef(0);

  useEffect(() => () => controller.dispose(), [controller]);
  useOutsideEvents(controller);
  useFailureEvents(controller);

  useEffect(() => {
    setTree(view.tree);
  }, [view.tree]);

  useEffect(() => {
    links.setTree(tree);
  }, [links, tree]);

  useEvent(events.binderChanged, ({ tree: next }) => {
    setTree(next);
    // The core sends document_missing, then the tree without that Document (it moved to `missing`).
    // The selection stays so the missing pane and the typed text survive until Recreate file.
    const keepMissing = (id: string) =>
      controller.getSnapshot().missing && next.missing.some((item) => item.id === id);
    setSelectedId((current) =>
      current && (findNode(next, current) || keepMissing(current)) ? current : null,
    );
    setExpanded((current) => {
      const live = new Set(folderIds(next));
      const kept = [...current].filter((id) => live.has(id));
      return kept.length === current.size ? current : new Set(kept);
    });
  });

  const live = selectedId ? findNode(tree, selectedId) : null;
  // The last live node of a selected Document that has since moved to `missing`.
  const lastLive = useRef<NodeDto | null>(null);
  if (live) lastLive.current = live;
  const selected =
    live ??
    (selectedId &&
    lastLive.current?.id === selectedId &&
    tree.missing.some((m) => m.id === selectedId)
      ? lastLive.current
      : null);
  const selectedKind = selected ? kindOf(selected) : null;
  const { afterShow, restoredFailed, saveState } = useRestoreState({
    controller,
    tracker,
    restore: view.restore,
    openDocId: selectedKind === "document" && notText !== selectedId ? selectedId : null,
    expanded,
    binderWidth: width,
  });

  /** Saves the open Document first. The selection moves only when that save worked. */
  const requestSelect = useCallback(
    async (id: string | null) => {
      const ticket = ++selection.current;
      try {
        await controller.flush();
      } catch (error) {
        if (ticket === selection.current) hold.current.onFailure?.(error);
        return;
      }
      if (ticket === selection.current) setSelectedId(id);
    },
    [controller],
  );

  const treeNow = useRef(tree);
  treeNow.current = tree;
  useEffect(() => {
    links.open = (id) => {
      const folders = ancestorFolderIds(treeNow.current, id);
      if (folders.length) setExpanded((current) => new Set([...current, ...folders]));
      void requestSelect(id);
    };
    links.notify = setLinkNote;
  }, [links, requestSelect]);
  useEffect(() => {
    if (linkNote === null) return;
    const timer = setTimeout(() => setLinkNote(null), 4000);
    return () => clearTimeout(timer);
  }, [linkNote]);

  useEffect(() => {
    let live = true;
    if (selectedId && selectedKind === "document") {
      controller
        .show(selectedId)
        .then((result) => {
          if (!live) return;
          if (result.ok) {
            setNotText(null);
            afterShow(selectedId);
            controller.focus();
          } else if ((result.error as { kind?: string } | null)?.kind === "NotText") {
            setNotText(selectedId);
          } else if (restoredFailed(selectedId)) {
            setNotText(null);
            setSelectedId(null);
          } else {
            setNotText(null);
            hold.current.onFailure?.(result.error);
          }
        })
        .catch((error) => live && hold.current.onFailure?.(error));
    } else {
      setNotText(null);
      controller.close().catch((error) => hold.current.onFailure?.(error));
    }
    return () => {
      live = false;
    };
  }, [controller, selectedId, selectedKind, afterShow, restoredFailed]);

  const focus = useFocusMode(
    () => controller.focus(),
    (error) => hold.current.onFailure?.(error),
  );

  useEvent(events.menuChosen, ({ action }) => {
    if (action === "focus_mode") focus.toggle();
    else if (action === "save") controller.saveNow().catch(() => {});
    else if (action === "undo") controller.undo();
    else if (action === "redo") controller.redo();
    else if (action === "find") controller.openFind(false);
    else if (action === "replace") controller.openFind(true);
  });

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
      before: async () => {
        await controller.flush();
        await hold.current.beforeBinderAction();
      },
      onFailure: (error) => hold.current.onFailure?.(error),
    }),
    [controller],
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

  const isEditing = selectedKind === "document" && notText !== selectedId;
  const emptyKind: EmptyKind =
    selectedKind === null
      ? "nothing"
      : selectedKind === "folder"
        ? "folder"
        : selectedKind === "document"
          ? "not-text"
          : "cannot-show";

  return (
    <div className="window" data-project={view.name} data-focus={focus.focused ? "on" : undefined}>
      <div className="shell">
        {binderHidden || focus.focused ? null : (
          <aside
            className="binder"
            aria-label="Binder"
            style={{ ["--binder-w" as string]: `${width}px` }}
          >
            <Binder
              tree={tree}
              selectedId={selectedId}
              onSelect={(id) => void requestSelect(id)}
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
          {focus.focused ? null : (
            <nav className="crumb" aria-label="Path">
              {(selectedId ? pathOf(tree, selectedId) : null)?.map((part, at) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: names can repeat along a path
                <span key={at} className="crumb-part">
                  {part}
                </span>
              ))}
            </nav>
          )}
          <div className="pane">
            {isEditing && editor.missing ? (
              <MissingDocument controller={controller} name={selected?.name ?? ""} state={editor} />
            ) : isEditing ? (
              <EditorPane controller={controller} />
            ) : (
              <EmptyState kind={emptyKind} name={selected ? titleOf(selected) : ""} />
            )}
          </div>
        </main>
      </div>
      <OutsideChangeLayer controller={controller} name={selected?.name ?? ""} state={editor} />
      <SaveFailedLayer controller={controller} name={selected?.name ?? ""} state={editor} />
      {focus.focused ? (
        <footer className="focus-footer">
          <span className="focus-hint" data-faded={focus.hint ? undefined : "true"}>
            Esc to leave focus mode
          </span>
          <span>{isEditing && !editor.missing ? `${editor.words} words` : null}</span>
        </footer>
      ) : (
        <footer className="status" data-save-state={isEditing ? editor.saveState : undefined}>
          <span>{isEditing && !editor.missing ? `${editor.words} words` : null}</span>
          <span role="status">
            {linkNote !== null && !(isEditing && SAVE_PROBLEMS.has(editor.saveState))
              ? linkNote
              : isEditing && !editor.missing
                ? SAVE_LABEL[editor.saveState]
                : null}
          </span>
        </footer>
      )}
    </div>
  );
}
