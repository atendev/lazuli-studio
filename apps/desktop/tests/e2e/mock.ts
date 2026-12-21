import type { Page } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

/** An answer that makes the command reject with `__reject`, the way a failing core command does. */
export type Rejection = { __reject: unknown };
/**
 * An answer the backend gives once and then empties, like `launch_report`. It is remembered in
 * `sessionStorage`, so a page reload sees the emptied list and a fresh test starts full.
 */
export type Drain = { __drain: unknown; __empty: unknown };
type Handlers = Record<string, unknown>;

/** A command the page sent to the mocked core, kept on `window.__calls` for a spec to read back. */
export type Call = { cmd: string; args: Record<string, unknown> };

/** Page-side answers that need the command's arguments or their own state. */
export type CommandHandlers = Record<string, (args: Record<string, unknown>) => unknown>;

declare global {
  interface Window {
    __lazuliMockIPC: (
      cb: (cmd: string, args: Record<string, unknown>) => unknown,
      options?: { shouldMockEvents: boolean },
    ) => void;
    __lazuliEmit: (event: string, payload: unknown) => Promise<void>;
    __calls: Call[];
    /**
     * Set by a spec's own init script. Each entry wins over `mockTauri`'s table. Init scripts run in
     * no defined order, so a script spreads the handlers already there.
     */
    __handlers?: CommandHandlers;
  }
}

export type ProjectNode = { id: string; name: string; children: ProjectNode[] | null };

/** The window's Project view: `Part One` holds the given Documents, as `<name>.md`. */
export function aProject(
  documents: { id: string; name: string }[] = [{ id: "doc1", name: "Opening" }],
) {
  return {
    path: "/tmp/lazuli-e2e/My Novel",
    name: "My Novel",
    format: 1,
    labels: [],
    statuses: [],
    tree: {
      manuscript: [
        {
          id: "part",
          name: "Part One",
          children: documents.map((d) => ({ id: d.id, name: `${d.name}.md`, children: null })),
        },
      ],
      research: [],
      trash: [],
      missing: [],
    },
    restore: { expanded: ["part"] },
  };
}

/**
 * Injects Tauri's `mockIPC`, events included, before the app loads and records every command on
 * `window.__calls`. A command is answered by `window.__handlers` if the spec set one for it, else
 * from `answers`. The start screen's commands have default answers.
 */
export async function mockTauri(page: Page, answers: Handlers = {}) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    (table: Handlers) => {
      window.__calls = [];
      window.__lazuliMockIPC(
        (cmd, args) => {
          window.__calls.push({ cmd, args });
          const handler = window.__handlers?.[cmd];
          if (handler) return handler(args);
          const answer = table[cmd];
          if (answer && typeof answer === "object" && "__reject" in answer) {
            throw (answer as Rejection).__reject;
          }
          if (answer && typeof answer === "object" && "__drain" in answer) {
            const drain = answer as Drain;
            const key = `lazuli-mock-drained:${cmd}`;
            if (window.sessionStorage.getItem(key)) return drain.__empty;
            window.sessionStorage.setItem(key, "1");
            return drain.__drain;
          }
          return answer;
        },
        { shouldMockEvents: true },
      );
    },
    {
      launch_report: [],
      recent_projects: [],
      prefs_get: { theme: "system", zoom: null },
      ...answers,
    },
  );
}

/** A core stand-in that serves Documents by id. Each save answers a fresh hash, `h1`, `h2`, and so on. */
export async function mockDocuments(
  page: Page,
  texts: Record<string, string>,
  project: unknown = aProject(),
) {
  await mockTauri(page, { window_project: project, restore_state_set: null, document_close: null });
  await page.addInitScript((bodies: Record<string, string>) => {
    let saves = 0;
    window.__handlers = {
      ...window.__handlers,
      document_open: (args) => ({ text: bodies[String(args.id)] ?? "", hash: "h0" }),
      document_save: () => ({ result: "Saved", hash: `h${++saves}` }),
    };
  }, texts);
}

/** The recorded commands named `cmd`. */
export const calls = (page: Page, cmd: string) =>
  page.evaluate((name) => window.__calls.filter((c) => c.cmd === name), cmd);

/** Sends an event to the app the way the core would. */
export const emit = (page: Page, event: string, payload: unknown) =>
  page.evaluate(([name, data]) => window.__lazuliEmit(name as string, data), [event, payload]);
