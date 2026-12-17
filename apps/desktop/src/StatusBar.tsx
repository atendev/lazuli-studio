import { SAVE_LABEL } from "./EditorPane";
import type { Snapshot } from "./editorController";
import "./status.css";

/** Save states the link message never hides. */
const SAVE_PROBLEMS: ReadonlySet<string> = new Set(["failed", "conflict"]);

type Props = {
  focused: boolean;
  /** Whether the "Esc to leave focus mode" hint still shows. */
  hint: boolean;
  /** Whether a Document is open in the editor. */
  editing: boolean;
  editor: Snapshot;
  linkNote: string | null;
  /** True for the last moments of the link note, so it fades out before it clears. */
  noteLeaving?: boolean;
};

/** The footer: the word count and save state, or in focus mode the Esc hint, a cue for a failed save or a link note, and the word count. */
export function StatusBar({ focused, hint, editing, editor, linkNote, noteLeaving }: Props) {
  const words = <span>{editing && !editor.missing ? `${editor.words} words` : null}</span>;
  if (focused) {
    const state = editing && SAVE_PROBLEMS.has(editor.saveState) ? editor.saveState : null;
    const cue = state ? SAVE_LABEL[state] : linkNote;
    return (
      <footer className="focus-footer">
        <span className="focus-hint" data-faded={hint ? undefined : "true"}>
          Esc to leave focus mode
        </span>
        <span className="focus-end">
          <span
            role="status"
            className="focus-cue"
            data-save-state={state ?? undefined}
            data-leaving={!state && noteLeaving ? "true" : undefined}
          >
            {cue}
          </span>
          {words}
        </span>
      </footer>
    );
  }
  const showNote = linkNote !== null && !(editing && SAVE_PROBLEMS.has(editor.saveState));
  return (
    <footer className="status" data-save-state={editing ? editor.saveState : undefined}>
      {words}
      <span role="status" data-leaving={showNote && noteLeaving ? "true" : undefined}>
        {showNote ? linkNote : editing && !editor.missing ? SAVE_LABEL[editor.saveState] : null}
      </span>
    </footer>
  );
}
