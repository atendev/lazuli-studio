import { useState } from "react";
import { type CoreErrorDto, events, type ProjectChanged, type ProjectViewDto } from "./bindings";
import { useEvent } from "./hooks";

/** The view with the label and status lists an outside edit of project.json left. */
export function withProjectLists(
  view: ProjectViewDto | null,
  { labels, statuses }: ProjectChanged,
): ProjectViewDto | null {
  return view ? { ...view, labels, statuses } : view;
}

/**
 * Keeps the Project's label and status lists in step with outside edits of project.json, and holds the
 * error to tell the writer about when the edited file can't be used.
 */
export function useProjectFileEvents(
  setView: (update: (v: ProjectViewDto | null) => ProjectViewDto | null) => void,
) {
  const [invalid, setInvalid] = useState<CoreErrorDto | null>(null);
  useEvent(events.projectChanged, (changed) => setView((view) => withProjectLists(view, changed)));
  useEvent(events.projectFileInvalid, ({ error }) => setInvalid(error));
  return { invalid, dismissInvalid: () => setInvalid(null) };
}
