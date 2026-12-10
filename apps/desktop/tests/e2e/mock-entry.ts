import { emit } from "@tauri-apps/api/event";
import { mockIPC } from "@tauri-apps/api/mocks";

const w = window as unknown as { __lazuliMockIPC: typeof mockIPC; __lazuliEmit: typeof emit };
w.__lazuliMockIPC = mockIPC;
w.__lazuliEmit = emit;
