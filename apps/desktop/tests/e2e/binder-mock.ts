import type { Page } from "@playwright/test";
import { MOCK_BUNDLE } from "./global-setup";

export type Call = { cmd: string; args: Record<string, unknown> };

/** Opens a Project with an empty Binder and a core stand-in that keeps the tree and records each call. */
export async function mockBinder(page: Page, view: Record<string, unknown>) {
  await page.addInitScript({ path: MOCK_BUNDLE });
  await page.addInitScript((project: Record<string, unknown>) => {
    type Node = { id: string; name: string; children: Node[] | null };
    type Parent = { section: "manuscript" | "research" | "trash" } | { item: string };
    const w = window as unknown as {
      __lazuliMockIPC: (
        cb: (cmd: string, args: Record<string, unknown>) => unknown,
        o: object,
      ) => void;
      __lazuliEmit: (event: string, payload: unknown) => Promise<void>;
      __calls: { cmd: string; args: Record<string, unknown> }[];
      __push: () => void;
      /** While set, `document_open` waits for `__releaseOpen()` before it answers. */
      __holdOpen?: boolean;
      __releaseOpen?: () => void;
    };
    const tree = {
      manuscript: [] as Node[],
      research: [] as Node[],
      trash: [] as Node[],
      missing: [],
    };
    const origins = new Map<string, { parent: Parent; index: number }>();
    let seq = 0;
    w.__calls = [];

    const sections = ["manuscript", "research", "trash"] as const;
    const find = (id: string, list: Node[]): { list: Node[]; at: number } | null => {
      const look = (nodes: Node[]): { list: Node[]; at: number } | null => {
        for (const [at, n] of nodes.entries()) {
          if (n.id === id) return { list: nodes, at };
          const inner = n.children ? look(n.children) : null;
          if (inner) return inner;
        }
        return null;
      };
      return look(list);
    };
    const locate = (id: string) => {
      for (const s of sections) {
        const hit = find(id, tree[s]);
        if (hit) return hit;
      }
      return null;
    };
    const node = (id: string) => {
      const hit = locate(id);
      return hit ? hit.list[hit.at] : null;
    };
    const listOf = (parent: Parent): Node[] => {
      if ("section" in parent) return tree[parent.section];
      const owner = node(parent.item);
      if (!owner) throw { kind: "NotFound" };
      owner.children ??= [];
      return owner.children;
    };
    const parentOf = (id: string): Parent => {
      const walk = (nodes: Node[], parent: Parent): Parent | null => {
        for (const n of nodes) {
          if (n.id === id) return parent;
          const inner = n.children ? walk(n.children, { item: n.id }) : null;
          if (inner) return inner;
        }
        return null;
      };
      for (const s of sections) {
        const hit = walk(tree[s], { section: s });
        if (hit) return hit;
      }
      return { section: "manuscript" };
    };
    const insert = (list: Node[], item: Node, index: number | null) =>
      list.splice(index ?? list.length, 0, item);
    const take = (id: string) => {
      const hit = locate(id);
      if (!hit) throw { kind: "NotFound" };
      return hit.list.splice(hit.at, 1)[0] as Node;
    };
    const push = () => w.__lazuliEmit("binder-changed", { tree: structuredClone(tree) });
    w.__push = () => void push();

    const handlers: Record<string, (a: Record<string, unknown>) => unknown> = {
      item_create: (a) => {
        const kind = a.kind as string;
        const item: Node = {
          id: `n${++seq}`,
          name:
            kind === "folder"
              ? ((a.name as string | null) ?? "New Folder")
              : `${(a.name as string | null) ?? "Untitled"}.md`,
          children: kind === "folder" ? [] : null,
        };
        insert(listOf(a.parent as Parent), item, a.index as number | null);
        void push();
        return item;
      },
      item_rename: (a) => {
        const item = node(a.id as string);
        if (!item) throw { kind: "NotFound" };
        item.name = item.children ? (a.name as string) : `${a.name as string}.md`;
        void push();
        return null;
      },
      item_move: (a) => {
        const target = a.parent as Parent;
        if ("section" in target && target.section === "trash") throw { kind: "NotFound" };
        const item = take(a.id as string);
        insert(listOf(target), item, a.index as number | null);
        void push();
        return null;
      },
      item_trash: (a) => {
        const id = a.id as string;
        const from = locate(id);
        origins.set(id, { parent: parentOf(id), index: from?.at ?? 0 });
        insert(tree.trash, take(id), 0);
        void push();
        return null;
      },
      item_put_back: (a) => {
        const id = a.id as string;
        const origin = origins.get(id) ?? { parent: { section: "manuscript" } as Parent, index: 0 };
        insert(listOf(origin.parent), take(id), origin.index);
        void push();
        return null;
      },
      trash_remove: (a) => {
        take(a.id as string);
        void push();
        return null;
      },
      trash_empty: () => {
        tree.trash.length = 0;
        void push();
        return null;
      },
    };
    const fixed: Record<string, unknown> = {
      window_project: project,
      launch_report: [],
      recent_projects: [],
      prefs_get: { theme: "system", zoom: null },
      restore_state_set: null,
      document_open: { text: "", hash: "h0" },
      document_save: { result: "Saved", hash: "h1" },
      document_close: null,
    };

    w.__lazuliMockIPC(
      (cmd, args) => {
        if (cmd in handlers) {
          w.__calls.push({ cmd, args });
          return handlers[cmd]?.(args);
        }
        if (cmd === "document_open" && w.__holdOpen)
          return new Promise((done) => {
            w.__releaseOpen = () => {
              w.__holdOpen = false;
              done(fixed[cmd]);
            };
          });
        return fixed[cmd];
      },
      { shouldMockEvents: true },
    );
  }, view);
}

/** The commands the core stand-in has received, in order. */
export const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __calls: Call[] }).__calls);

/** Makes the core stand-in announce its whole tree, as an outside change would. */
export const announce = (page: Page) =>
  page.evaluate(() => (window as unknown as { __push: () => void }).__push());

/** Holds every later `document_open` unanswered, as a slow disk or a busy core would, until `releaseOpen`. */
export const holdOpen = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __holdOpen: boolean }).__holdOpen = true;
  });

/** Answers the held `document_open`. */
export const releaseOpen = (page: Page) =>
  page.evaluate(() => (window as unknown as { __releaseOpen: () => void }).__releaseOpen());
