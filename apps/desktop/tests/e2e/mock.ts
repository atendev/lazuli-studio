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

declare global {
  interface Window {
    __lazuliMockIPC: (cb: (cmd: string, args: Record<string, unknown>) => unknown) => void;
    __calls: Call[];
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
 * A core stand-in that serves Documents (`texts` by id) and records every document command on
 * `window.__calls`. Each save answers a fresh hash, `h1`, `h2`, and so on.
 */
export async function mockDocuments(
  page: Page,
  texts: Record<string, string>,
  project: unknown = aProject(),
) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript(
    ({ view, bodies }: { view: unknown; bodies: Record<string, string> }) => {
      window.__calls = [];
      let saves = 0;
      const fixed: Record<string, unknown> = {
        window_project: view,
        launch_report: [],
        recent_projects: [],
        prefs_get: { theme: "system", zoom: null },
        restore_state_set: null,
      };
      window.__lazuliMockIPC((cmd, args) => {
        if (cmd === "document_open") {
          window.__calls.push({ cmd, args });
          return { text: bodies[String(args.id)] ?? "", hash: "h0" };
        }
        if (cmd === "document_save") {
          window.__calls.push({ cmd, args });
          return { result: "Saved", hash: `h${++saves}` };
        }
        if (cmd === "document_close") {
          window.__calls.push({ cmd, args });
          return null;
        }
        return fixed[cmd];
      });
    },
    { view: project, bodies: texts },
  );
}

/** The recorded commands named `cmd`. */
export const calls = (page: Page, cmd: string) =>
  page.evaluate((name) => window.__calls.filter((c) => c.cmd === name), cmd);

/** Injects Tauri's `mockIPC` before the app loads and answers each command from `handlers`. */
export async function mockTauri(page: Page, handlers: Handlers) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript((answers: Handlers) => {
    const mock = (window as unknown as { __lazuliMockIPC: (cb: (cmd: string) => unknown) => void })
      .__lazuliMockIPC;
    mock((cmd) => {
      const answer = answers[cmd];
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
    });
  }, handlers);
}
