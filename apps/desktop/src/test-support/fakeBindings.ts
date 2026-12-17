import { vi } from "vitest";
import type {
  BinderDto,
  MenuDto,
  MenuItemDto,
  MenuStateDto,
  NodeDto,
  OpenFailureDto,
  PrefsDto,
  ProjectViewDto,
} from "../bindings";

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

function item(
  id: string,
  label: string,
  accelerator: string | null,
  needsProject: boolean,
  native = false,
): { kind: "item"; item: MenuItemDto } {
  return { kind: "item", item: { id, label, accelerator, needsProject, native } };
}

const SEP = { kind: "separator" } as const;

/** The menu table as the shell sends it, in the order of `docs/v010-scope.md`. */
export const FAKE_MENU: MenuDto[] = [
  {
    label: "File",
    rows: [
      item("new_project", "New Project…", "CmdOrCtrl+Alt+N", false),
      item("open_project", "Open Project…", "CmdOrCtrl+O", false),
      { kind: "recent", label: "Open Recent" },
      SEP,
      item("new_document", "New Document", "CmdOrCtrl+N", true),
      item("new_folder", "New Folder", "CmdOrCtrl+Shift+N", true),
      item("save", "Save", "CmdOrCtrl+S", true),
      SEP,
      item("close_window", "Close Window", "CmdOrCtrl+W", false),
      item("quit", "Quit", "CmdOrCtrl+Q", false),
    ],
  },
  {
    label: "Edit",
    rows: [
      item("undo", "Undo", "CmdOrCtrl+Z", true),
      item("redo", "Redo", "CmdOrCtrl+Shift+Z", true),
      SEP,
      item("cut", "Cut", "CmdOrCtrl+X", false, true),
      item("copy", "Copy", "CmdOrCtrl+C", false, true),
      item("paste", "Paste", "CmdOrCtrl+V", false, true),
      SEP,
      item("find", "Find", "CmdOrCtrl+F", true),
      item("replace", "Replace", "CmdOrCtrl+H", true),
      SEP,
      item("rename", "Rename", "F2", true),
      item("move_to_trash", "Move to Trash", null, true),
      item("empty_trash", "Empty Trash…", null, true),
    ],
  },
  {
    label: "View",
    rows: [
      item("focus_mode", "Focus mode", "F11", true),
      item("hide_binder", "Hide Binder", "CmdOrCtrl+\\", true),
      SEP,
      {
        kind: "theme",
        label: "Theme",
        items: [
          item("theme_system", "System", null, false).item,
          item("theme_light", "Light", null, false).item,
          item("theme_dark", "Dark", null, false).item,
        ],
      },
      SEP,
      item("zoom_in", "Zoom in", "CmdOrCtrl+=", false),
      item("zoom_out", "Zoom out", "CmdOrCtrl+-", false),
      item("zoom_reset", "Actual size", "CmdOrCtrl+0", false),
    ],
  },
  {
    label: "Help",
    rows: [
      item("shortcuts", "Keyboard Shortcuts", null, false),
      item("about", "About Lazuli", null, false),
    ],
  },
];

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
  trashRemove: vi.fn(),
  trashEmpty: vi.fn(),
  menuTable: vi.fn<() => Promise<MenuDto[]>>(),
  menuState: vi.fn<() => Promise<MenuStateDto>>(),
  menuInvoke: vi.fn<(id: string) => Promise<null>>(),
  documentOpen: vi.fn(),
  documentSave: vi.fn(),
  documentClose: vi.fn(),
  documentResolve: vi.fn(),
  documentRecreate: vi.fn(),
  snapshotWrite: vi.fn(),
  saveCopy: vi.fn(),
  revealSavedCopy: vi.fn(),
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

/** A Binder with the given Manuscript and Research nodes and an empty Trash. */
export const aTree = (manuscript: NodeDto[], research: NodeDto[] = []): BinderDto => ({
  manuscript,
  research,
  trash: [],
  missing: [],
});

/** A Project view holding `tree`, with the saved window state `restore`. */
export const aProjectWith = (
  tree: BinderDto,
  restore: Record<string, unknown> | null = null,
): ProjectViewDto => ({ ...aProject(), tree, restore: restore as never });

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
  commands.trashRemove.mockReset().mockResolvedValue(null);
  commands.trashEmpty.mockReset().mockResolvedValue(0);
  commands.menuTable.mockReset().mockResolvedValue(FAKE_MENU);
  commands.menuState
    .mockReset()
    .mockResolvedValue({ hasProject: true, theme: "system", recents: [] });
  commands.menuInvoke.mockReset().mockResolvedValue(null);
  commands.documentOpen.mockReset();
  commands.documentSave.mockReset();
  commands.documentClose.mockReset().mockResolvedValue(null);
  commands.documentResolve.mockReset();
  commands.documentRecreate.mockReset();
  commands.snapshotWrite.mockReset().mockResolvedValue(null);
  commands.saveCopy.mockReset().mockResolvedValue(null);
  commands.revealSavedCopy.mockReset().mockResolvedValue(null);
  commands.projectClose.mockReset().mockResolvedValue(null);
  chooseFolder.mockReset().mockResolvedValue(null);
  homeFolder.mockReset().mockResolvedValue("/home/a");
  chooseSavePath.mockReset().mockResolvedValue(null);
}
