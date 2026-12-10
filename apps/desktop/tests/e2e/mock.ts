import type { Page } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

/** An answer that makes the command reject with `__reject`, the way a failing core command does. */
export type Rejection = { __reject: unknown };
type Handlers = Record<string, unknown>;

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
      return answer;
    });
  }, handlers);
}
