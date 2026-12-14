import { vi } from "vitest";
import type { OpenFailureDto, PrefsDto, ProjectViewDto } from "./bindings";

type Listener = (event: { payload: unknown }) => void;

const listeners = new Map<string, Set<Listener>>();

function fakeEvent(name: string) {
  return {
    listen: (cb: Listener) => {
      const set = listeners.get(name) ?? new Set<Listener>();
      set.add(cb);
      listeners.set(name, set);
      return Promise.resolve(() => {
        set.delete(cb);
      });
    },
  };
}

/** A stand-in for the generated `commands`. Every test resets it with `resetFakes`. */
export const commands = {
  appVersion: vi.fn<() => Promise<string>>(),
  windowProject: vi.fn<() => Promise<ProjectViewDto | null>>(),
  launchReport: vi.fn<() => Promise<OpenFailureDto[]>>(),
  recentProjects: vi.fn<() => Promise<string[]>>(),
  prefsGet: vi.fn<() => Promise<PrefsDto>>(),
  focusModeSet: vi.fn<(on: boolean) => Promise<null>>(),
  projectOpen: vi.fn(),
  projectCreate: vi.fn(),
  restoreStateSet: vi.fn(),
  flushDone: vi.fn(),
  itemCreate: vi.fn(),
  itemRename: vi.fn(),
  itemMove: vi.fn(),
  itemTrash: vi.fn(),
  itemPutBack: vi.fn(),
  trashEmptyAsk: vi.fn(),
  documentOpen: vi.fn(),
  documentSave: vi.fn(),
  documentClose: vi.fn(),
  documentResolve: vi.fn(),
  documentRecreate: vi.fn(),
  snapshotWrite: vi.fn(),
  saveCopy: vi.fn(),
  projectClose: vi.fn(),
};

export const events = {
  actionFailed: fakeEvent("action-failed"),
  binderChanged: fakeEvent("binder-changed"),
  documentChanged: fakeEvent("document-changed"),
  documentMissing: fakeEvent("document-missing"),
  flushRequest: fakeEvent("flush-request"),
  flushTimedOut: fakeEvent("flush-timed-out"),
  menuChosen: fakeEvent("menu-chosen"),
  newProjectRequested: fakeEvent("new-project-requested"),
  openFailed: fakeEvent("open-failed"),
  prefsChanged: fakeEvent("prefs-changed"),
  projectAttached: fakeEvent("project-attached"),
  projectChanged: fakeEvent("project-changed"),
  projectFileInvalid: fakeEvent("project-file-invalid"),
};

/** The native folder picker. */
export const chooseFolder = vi.fn<(title: string) => Promise<string | null>>();

/** The writer's home folder. */
export const homeFolder = vi.fn<() => Promise<string>>();

/** The native Save a copy dialog. */
export const chooseSavePath =
  vi.fn<(title: string, defaultName: string) => Promise<string | null>>();

/** How many live listeners an event has, so a test can tell that a window is subscribed. */
export function listenerCount(name: string): number {
  return listeners.get(name)?.size ?? 0;
}

/** Delivers an event to every window that listens for it. */
export async function emit(name: string, payload: unknown) {
  for (const cb of [...(listeners.get(name) ?? [])]) cb({ payload });
}

export function aProject(name = "My Novel"): ProjectViewDto {
  return {
    path: `/tmp/${name}`,
    name,
    format: 1,
    labels: [],
    statuses: [],
    tree: { manuscript: [], research: [], trash: [], missing: [] },
    restore: null,
  };
}

/** Puts every fake back to a start screen with no recent Projects and a System theme. */
export function resetFakes() {
  listeners.clear();
  commands.appVersion.mockReset().mockResolvedValue("9.9.9");
  commands.windowProject.mockReset().mockResolvedValue(null);
  commands.launchReport.mockReset().mockResolvedValue([]);
  commands.recentProjects.mockReset().mockResolvedValue([]);
  commands.prefsGet.mockReset().mockResolvedValue({ theme: "system", zoom: null });
  commands.focusModeSet.mockReset().mockResolvedValue(null);
  commands.projectOpen.mockReset();
  commands.projectCreate.mockReset();
  commands.restoreStateSet.mockReset().mockResolvedValue(null);
  commands.flushDone.mockReset().mockResolvedValue(null);
  commands.itemCreate.mockReset();
  commands.itemRename.mockReset().mockResolvedValue(null);
  commands.itemMove.mockReset().mockResolvedValue(null);
  commands.itemTrash.mockReset().mockResolvedValue(null);
  commands.itemPutBack.mockReset().mockResolvedValue(null);
  commands.trashEmptyAsk.mockReset().mockResolvedValue(0);
  commands.documentOpen.mockReset();
  commands.documentSave.mockReset();
  commands.documentClose.mockReset().mockResolvedValue(null);
  commands.documentResolve.mockReset();
  commands.documentRecreate.mockReset();
  commands.snapshotWrite.mockReset().mockResolvedValue(null);
  commands.saveCopy.mockReset().mockResolvedValue(null);
  commands.projectClose.mockReset().mockResolvedValue(null);
  chooseFolder.mockReset().mockResolvedValue(null);
  homeFolder.mockReset().mockResolvedValue("/home/a");
  chooseSavePath.mockReset().mockResolvedValue(null);
}
