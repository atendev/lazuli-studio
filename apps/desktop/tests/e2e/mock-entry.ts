import { mockIPC } from "@tauri-apps/api/mocks";

(window as unknown as { __lazuliMockIPC: typeof mockIPC }).__lazuliMockIPC = mockIPC;
