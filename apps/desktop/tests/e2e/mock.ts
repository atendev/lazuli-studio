import type { Page } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

type Handlers = Record<string, unknown>;

/** Injects Tauri's `mockIPC` before the app loads and answers each command from `handlers`. */
export async function mockTauri(page: Page, handlers: Handlers) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript((answers: Handlers) => {
    const mock = (window as unknown as { __lazuliMockIPC: (cb: (cmd: string) => unknown) => void })
      .__lazuliMockIPC;
    mock((cmd) => answers[cmd]);
  }, handlers);
}
