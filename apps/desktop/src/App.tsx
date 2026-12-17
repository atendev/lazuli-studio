import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useEffect, useState } from "react";
import { About } from "./About";
import {
  type CoreErrorDto,
  commands,
  events,
  type OpenFailureDto,
  type OpenResultDto,
  type ProjectViewDto,
} from "./bindings";
import { coreErrorOf } from "./coreError";
import { useEvent, usePrefs } from "./hooks";
import { imeUndoInFields } from "./imeUndo";
import { NewProjectDialog } from "./NewProjectDialog";
import { chooseFolder, homeFolder } from "./native";
import { ActionFailedDialog, OpenFailedDialog } from "./OpenFailedDialog";
import { ProjectFileNotice } from "./ProjectFileNotice";
import { ProjectWindow } from "./ProjectWindow";
import { useProjectFileEvents } from "./projectFile";
import { ShortcutHelp } from "./ShortcutHelp";
import { StartScreen } from "./StartScreen";
import { type OpenDocTitle, WindowFrame } from "./TitleBar";

/** The About window loads this route. */
export function isAboutRoute(location: Pick<Location, "pathname" | "hash"> = window.location) {
  return location.pathname === "/about" || location.hash === "#/about";
}

/** The Keyboard Shortcuts window loads this route. */
export function isShortcutsRoute(location: Pick<Location, "pathname" | "hash"> = window.location) {
  return location.pathname === "/shortcuts" || location.hash === "#/shortcuts";
}

function toCoreError(error: unknown): CoreErrorDto {
  return coreErrorOf(error) ?? { kind: "Io", message: String(error) };
}

/** The app window or the start screen, with the dialogs that float over either. */
function MainWindow() {
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState<ProjectViewDto | null>(null);
  const [openDoc, setOpenDoc] = useState<OpenDocTitle | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [failures, setFailures] = useState<OpenFailureDto[]>([]);
  const [newParent, setNewParent] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ error: CoreErrorDto; action?: string } | null>(
    null,
  );
  const [binderHidden, setBinderHidden] = useState(false);

  const refreshRecent = useCallback(() => {
    commands.recentProjects().then(setRecent, () => {});
  }, []);

  useEffect(() => {
    let live = true;
    Promise.allSettled([
      commands.windowProject(),
      commands.launchReport(),
      commands.recentProjects(),
    ]).then(([project, report, recents]) => {
      // Reading the launch report empties it, so a result from a pass that has since been
      // cleaned up (StrictMode runs this effect twice) must still be kept.
      if (report.status === "fulfilled" && report.value.length > 0) {
        setFailures((current) => [...current, ...report.value]);
      }
      if (!live) return;
      if (project.status === "fulfilled") setView(project.value);
      if (recents.status === "fulfilled") setRecent(recents.value);
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const project = view?.name ?? "Lazuli";
    const doc = view ? openDoc : null;
    const title = doc ? `${doc.edited ? "\u2022 " : ""}${doc.name} \u2013 ${project}` : project;
    document.title = title;
    Promise.resolve()
      .then(() => getCurrentWindow().setTitle(title))
      .catch(() => {});
  }, [view, openDoc]);

  const projectFile = useProjectFileEvents(setView);
  useEvent(events.openFailed, ({ failure }) => setFailures((current) => [...current, failure]));
  useEvent(events.newProjectRequested, ({ parentDir }) => setNewParent(parentDir));
  useEvent(events.actionFailed, ({ error }) => setActionError({ error }));
  useEvent(events.projectAttached, () => {
    commands.windowProject().then(setView, () => {});
    refreshRecent();
  });
  useEvent(events.menuChosen, ({ action }) => {
    if (action === "hide_binder") setBinderHidden((hidden) => !hidden);
  });

  const handleResult = useCallback(
    (result: OpenResultDto) => {
      if (result.kind === "opened") setView(result.view);
      refreshRecent();
    },
    [refreshRecent],
  );

  async function openPath(path: string) {
    try {
      handleResult(await commands.projectOpen(path));
    } catch (error) {
      setFailures((current) => [...current, { path, error: toCoreError(error) }]);
    }
  }

  async function pickAndOpen() {
    const path = await chooseFolder("Open Project");
    if (path) await openPath(path);
  }

  async function startNew() {
    const path = await homeFolder().catch(() => chooseFolder("Choose where to make the Project"));
    if (path) setNewParent(path);
  }

  async function create(parentDir: string, name: string) {
    const result = await commands.projectCreate(parentDir, name);
    setNewParent(null);
    handleResult(result);
  }

  const failure = failures[0];

  return (
    <WindowFrame title={view?.name ?? "Lazuli"} doc={view ? openDoc : null} controls="all">
      {!loaded ? null : view ? (
        <ProjectWindow
          view={view}
          binderHidden={binderHidden}
          onFailure={(error, action) => setActionError({ error: toCoreError(error), action })}
          onOpenDoc={setOpenDoc}
        />
      ) : (
        <StartScreen
          recent={recent}
          onNew={() => void startNew()}
          onOpen={() => void pickAndOpen()}
          onOpenRecent={(path) => void openPath(path)}
        />
      )}
      {newParent !== null ? (
        <NewProjectDialog
          parentDir={newParent}
          onCreate={create}
          onCancel={() => setNewParent(null)}
        />
      ) : null}
      {failure ? (
        <OpenFailedDialog
          failure={failure}
          onClose={() => setFailures((all) => all.slice(1))}
          onChooseAnother={() => {
            setFailures((all) => all.slice(1));
            void pickAndOpen();
          }}
        />
      ) : null}
      {projectFile.invalid ? (
        <ProjectFileNotice
          error={projectFile.invalid}
          project={view}
          onClose={projectFile.dismissInvalid}
        />
      ) : null}
      {actionError ? (
        <ActionFailedDialog
          error={actionError.error}
          action={actionError.action}
          onClose={() => setActionError(null)}
        />
      ) : null}
    </WindowFrame>
  );
}

/** The one React app. Every window loads it; the route picks the screen. */
export function App() {
  usePrefs();
  useEffect(imeUndoInFields, []);
  if (isAboutRoute()) {
    return (
      <WindowFrame title="About Lazuli" controls="close">
        <About />
      </WindowFrame>
    );
  }
  if (isShortcutsRoute()) {
    return (
      <WindowFrame title="Keyboard Shortcuts" controls="close">
        <ShortcutHelp />
      </WindowFrame>
    );
  }
  return <MainWindow />;
}
