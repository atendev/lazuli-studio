import { useEffect, useRef } from "react";
import type { EditorController, SaveState } from "./editorController";
import { Icon, type IconName } from "./Icons";
import "./editorPane.css";

/** The status bar's wording for each save state. */
export const SAVE_LABEL: Record<SaveState, string> = {
  saved: "Saved",
  edited: "Edited",
  saving: "Saving…",
  failed: "Not saved",
  conflict: "Changed outside Lazuli",
};

/** Hosts the controller's one CodeMirror view. */
export function EditorPane({ controller }: { controller: EditorController }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    return controller.attach(parent);
  }, [controller]);
  return <div className="cm-host" ref={host} data-testid="editor" />;
}

export type EmptyKind = "nothing" | "folder" | "cannot-show" | "not-text";

const EMPTY: Record<EmptyKind, { icon: IconName; title: (name: string) => string; hint: string }> =
  {
    nothing: {
      icon: "file-text",
      title: () => "No Document open",
      hint: "Pick a Document in the Binder to start writing.",
    },
    folder: {
      icon: "folder",
      title: (name) => name,
      hint: "This is a Folder. It holds Documents. Pick one inside it to write.",
    },
    "cannot-show": {
      icon: "file-question",
      title: (name) => name,
      hint: "Lazuli can’t show this kind of file. It stays in your Project, untouched.",
    },
    "not-text": {
      icon: "alert",
      title: (name) => `${name} can’t be opened`,
      hint: "Lazuli can only open plain text files that aren’t very large, and this one is either not plain text or too big. It stays as it is and Lazuli never changes it. To edit it, open it in another app.",
    },
  };

/** What the pane shows for a Binder selection that has no editor (approved design, option A). */
export function EmptyState({ kind, name }: { kind: EmptyKind; name: string }) {
  const spec = EMPTY[kind];
  return (
    <div className="empty-state" data-empty={kind}>
      <Icon name={spec.icon} size={28} />
      <p className="empty-title">{spec.title(name)}</p>
      <p className="empty-hint">{spec.hint}</p>
    </div>
  );
}
