import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Binder, type BinderApi, type BinderHandle } from "./Binder";
import { BinderGrip } from "./BinderGrip";
import { createAndReveal, guarded } from "./binderFlow";
import {
  clampBinderWidth,
  findNode,
  folderIds,
  kindOf,
  newItemTarget,
  pathOf,
  sectionOf,
  titleOf,
} from "./binderModel";
import { type BinderDto, commands, events, type NodeDto, type ProjectViewDto } from "./bindings";
import { coreErrorOf } from "./coreError";
import { EditorPane, type EmptyKind, EmptyState } from "./EditorPane";
import { EmptyTrashDialog } from "./EmptyTrashDialog";
import { EditorController } from "./editorController";
import { FocusReveal } from "./FocusReveal";
import { useFocusMode } from "./focusMode";
import { useEvent } from "./hooks";
import { projectLinks } from "./livePreview/projectLinks";
import { ancestorFolderIds, createProjectLinks } from "./livePreview/windowLinks";
import type { ProjectAction } from "./menuActions";
import { chooseSavePath } from "./native";
import { MissingDocument, OutsideChangeLayer, useOutsideEvents } from "./OutsideChangeDialog";
import { RemoveTrashItemDialog } from "./RemoveTrashItemDialog";
import { restoredDocument, useRestoreState, ViewportTracker } from "./restoreState";
import { SaveFailedLayer, useCloseFlush, useFailureEvents } from "./SaveFailedDialog";
import { StatusBar } from "./StatusBar";
import type { OpenDocTitle } from "./TitleBar";
import { ToastLayer, useToast } from "./Toast";
import "./projectWindow.css";
import "./binder.css";

type Props = {
  view: ProjectViewDto;
  binderHidden: boolean;
  /** Called before every rename, move and trash. It rejects when the open Document could not be saved. */
  beforeBinderAction?: () => Promise<void>;
  onFailure?: (error: unknown, action?: string) => void;
  /** Called with the open Document's title and unsaved state, and with null when none is open. */
  onOpenDoc?: (doc: OpenDocTitle | null) => void;
};

const noop = () => Promise.resolve();

/** True while the Binder's rename field holds the focus. */
function renamingInBinder(): boolean {
  return document.activeElement?.matches("input.rename") ?? false;
}

/** The app window: Binder column, breadcrumb strip, editor area and status bar. */
export function ProjectWindow({
  view,
  binderHidden,
  beforeBinderAction = noop,
  onFailure,
  onOpenDoc,
}: Props) {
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
  const [noteLeaving, setNoteLeaving] = useState(false);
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
          revealCopy: () => commands.revealSavedCopy(),
          closeWindow: () => commands.projectClose(),
        },
      ),
  );
  const editor = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  /** The Document whose file the editor refused to show as text. */
  const [notText, setNotText] = useState<string | null>(null);
  const selection = useRef(0);
  const keyOpen = useRef(false);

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
  const { afterShow, takeFailedRestore, saveState, writeState } = useRestoreState({
    controller,
    tracker,
    restore: view.restore,
    openDocId: selectedKind === "document" && notText !== selectedId ? selectedId : null,
    expanded,
    binderWidth: width,
  });
  useCloseFlush(controller, writeState);

  const openName =
    selectedKind === "document" && selected && notText !== selectedId ? titleOf(selected) : null;
  const edited = editor.saveState !== "saved";
  useEffect(() => {
    onOpenDoc?.(openName === null ? null : { name: openName, edited });
  }, [onOpenDoc, openName, edited]);

  /** Saves the open Document first. The selection moves only when that save worked. */
  const requestSelect = useCallback(
    async (id: string | null, via?: "key" | "click") => {
      const ticket = ++selection.current;
      keyOpen.current = via === "key";
      try {
        await controller.saveNow();
      } catch (error) {
        if (ticket === selection.current) hold.current.onFailure?.(error);
        return false;
      }
      if (ticket !== selection.current) return false;
      setSelectedId(id);
      return true;
    },
    [controller],
  );

  const treeNow = useRef(tree);
  treeNow.current = tree;
  const selectedNow = useRef(selectedId);
  selectedNow.current = selectedId;
  useEffect(() => {
    links.open = (id) => {
      const folders = ancestorFolderIds(treeNow.current, id);
      if (folders.length) setExpanded((current) => new Set([...current, ...folders]));
      void requestSelect(id);
    };
    links.notify = setLinkNote;
  }, [links, requestSelect]);
  useEffect(() => {
    setNoteLeaving(false);
    if (linkNote === null) return;
    const leave = setTimeout(() => setNoteLeaving(true), 3760);
    const timer = setTimeout(() => setLinkNote(null), 4000);
    return () => {
      clearTimeout(leave);
      clearTimeout(timer);
    };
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
            // The open can finish after the writer has started renaming a row. Stealing focus then blurs
            // the field, which closes it, so the editor leaves the focus alone while the rename field has it.
            // A Trash row keeps the focus too: Delete and Backspace act on the row, not on its text.
            // A Document opened by a Binder key keeps it as well, so the arrows keep walking the tree.
            if (
              !renamingInBinder() &&
              !keyOpen.current &&
              sectionOf(treeNow.current, selectedId) !== "trash"
            )
              controller.focus();
          } else if (coreErrorOf(result.error)?.kind === "NotText") {
            setNotText(selectedId);
          } else if (takeFailedRestore(selectedId)) {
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
  }, [controller, selectedId, selectedKind, afterShow, takeFailedRestore]);

  const focus = useFocusMode(
    () => controller.focus(),
    (error) => hold.current.onFailure?.(error),
    () => controller.focus(),
  );

  const binderRef = useRef<BinderHandle>(null);
  const { toast, show: showToast, dismiss: dismissToast } = useToast();
  /** The Empty Trash dialog: closed, asking, or emptying. */
  const [trashAsk, setTrashAsk] = useState<"ask" | "working" | null>(null);

  /** The Remove from Trash dialog: the row it asks about, and whether the move is under way. */
  const [removeAsk, setRemoveAsk] = useState<{
    id: string;
    title: string;
    working: boolean;
  } | null>(null);

  const guard = useMemo(
    () => ({
      before: async () => {
        await controller.saveNow();
        await hold.current.beforeBinderAction();
      },
      onFailure: (error: unknown, action?: string) => hold.current.onFailure?.(error, action),
    }),
    [controller],
  );
  /** One Binder action from the menu: the flush hook first, and nothing happens when it rejects. */
  const binderAction = (run: () => Promise<unknown>, action?: string) =>
    guarded({ ...guard, onFailure: (error) => hold.current.onFailure?.(error, action) }, run);

  const api = useMemo<BinderApi>(
    () => ({
      create: async (parent, index, kind) =>
        (await commands.itemCreate(parent, index, kind, null)).id,
      rename: (id, name) => commands.itemRename(id, name),
      move: (id, parent, index) => commands.itemMove(id, parent, index),
      trash: (id) => commands.itemTrash(id),
      putBack: (id) => commands.itemPutBack(id),
      trashed: (id, title) =>
        showToast(`Moved “${title}” to the Trash.`, {
          label: "Undo",
          run: () =>
            void guarded(
              {
                ...guard,
                onFailure: (error) => hold.current.onFailure?.(error, "Couldn’t put the Item back"),
              },
              () => commands.itemPutBack(id),
            ),
        }),
      emptyTrash: async () => setTrashAsk("ask"),
      removeFromTrash: async (id, title) => setRemoveAsk({ id, title, working: false }),
      ...guard,
    }),
    [guard, showToast],
  );

  const createItem = (kind: "document" | "folder") => {
    const { parent, index } = newItemTarget(treeNow.current, selectedNow.current);
    void binderAction(
      () =>
        createAndReveal(
          api.create,
          {
            expand: (folder) => setExpanded((current) => new Set(current).add(folder)),
            select: (id) => void requestSelect(id),
          },
          parent,
          kind,
          index,
        ),
      kind === "folder" ? "Couldn’t create the Folder" : "Couldn’t create the Document",
    );
  };

  const actions: Record<ProjectAction, () => void> = {
    focus_mode: () => focus.toggle(),
    save: () => controller.saveNow().catch(() => {}),
    undo: () => controller.undo(),
    redo: () => controller.redo(),
    find: () => controller.openFind(false),
    replace: () => controller.openFind(true),
    new_document: () => createItem("document"),
    new_folder: () => createItem("folder"),
    rename: () => binderRef.current?.rename(),
    move_to_trash: () => {
      const id = selectedNow.current;
      const node = id ? findNode(treeNow.current, id) : null;
      if (id && node && sectionOf(treeNow.current, id) !== "trash")
        void binderAction(async () => {
          await api.trash(id);
          api.trashed?.(id, titleOf(node));
        }, "Couldn’t move to the Trash");
    },
    empty_trash: () => {
      if (treeNow.current.trash.length === 0) showToast("The Trash is already empty.");
      else void binderAction(async () => setTrashAsk("ask"));
    },
  };
  useEvent(events.menuChosen, ({ action }) => {
    if (action in actions) actions[action as ProjectAction]();
  });

  async function confirmEmptyTrash() {
    setTrashAsk("working");
    try {
      await commands.trashEmpty();
    } catch (error) {
      hold.current.onFailure?.(error, "Couldn’t empty the Trash");
    }
    setTrashAsk(null);
    controller.focus();
  }

  async function confirmRemoveFromTrash() {
    if (!removeAsk) return;
    setRemoveAsk({ ...removeAsk, working: true });
    try {
      await commands.trashRemove(removeAsk.id);
    } catch (error) {
      hold.current.onFailure?.(error, "Couldn’t remove the Item");
    }
    setRemoveAsk(null);
    controller.focus();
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
    <div
      className="window"
      data-project={view.name}
      data-focus={focus.focused ? "on" : undefined}
      data-pin={focus.pin === null ? undefined : "true"}
      style={focus.pin === null ? undefined : { ["--lz-column-pin" as string]: `${focus.pin}px` }}
    >
      <div className="shell">
        {binderHidden || focus.focused ? null : (
          <aside
            className="binder"
            aria-label="Binder"
            style={{ ["--binder-w" as string]: `${width}px` }}
          >
            <div className="binder-scroll">
              <Binder
                tree={tree}
                selectedId={selectedId}
                onSelect={(id, via) => {
                  const again = via === "click" && id !== null && id === selectedId;
                  void requestSelect(id, via).then((moved) => {
                    // The effect below only runs when the selection changes, so a click on the row that is
                    // already open (one a Binder key reached) focuses the editor here.
                    if (
                      moved &&
                      again &&
                      !renamingInBinder() &&
                      selectedKind === "document" &&
                      sectionOf(treeNow.current, id) !== "trash"
                    )
                      controller.focus();
                  });
                }}
                onWrite={() => controller.focus()}
                expanded={expanded}
                onExpanded={(next) => {
                  setExpanded(next);
                  saveState({ expanded: [...next] });
                }}
                api={api}
                handle={binderRef}
              />
            </div>
            <BinderGrip
              width={width}
              onResize={setWidth}
              onCommit={(binderWidth) => saveState({ binderWidth })}
            />
          </aside>
        )}
        <main className="editor">
          {focus.focused ? null : (
            <nav className="crumb" aria-label="Path">
              {(selectedId ? pathOf(tree, selectedId) : null)?.map((part, at) => (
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
      {trashAsk ? (
        <EmptyTrashDialog
          project={view.name}
          count={tree.trash.length}
          working={trashAsk === "working"}
          onCancel={() => {
            setTrashAsk(null);
            controller.focus();
          }}
          onConfirm={() => void confirmEmptyTrash()}
        />
      ) : null}
      {removeAsk ? (
        <RemoveTrashItemDialog
          project={view.name}
          title={removeAsk.title}
          working={removeAsk.working}
          onCancel={() => {
            setRemoveAsk(null);
            controller.focus();
          }}
          onConfirm={() => void confirmRemoveFromTrash()}
        />
      ) : null}
      <ToastLayer toast={toast} onDismiss={dismissToast} />
      {focus.focused ? (
        <FocusReveal
          title={selected ? `${titleOf(selected)} \u2013 ${view.name}` : view.name}
          onLeave={focus.leave}
        />
      ) : null}
      <StatusBar
        focused={focus.focused}
        hint={focus.hint}
        editing={isEditing}
        editor={editor}
        linkNote={linkNote}
        noteLeaving={noteLeaving}
      />
    </div>
  );
}
