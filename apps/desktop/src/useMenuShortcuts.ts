import { type Dispatch, type RefObject, type SetStateAction, useEffect, useRef } from "react";
import { commands, type MenuDto, type MenuStateDto } from "./bindings";
import { dialogIsOpen } from "./dialogOpen";
import {
  entriesOf,
  fieldKeepsKey,
  flatItems,
  matchesAccelerator,
  mnemonicOf,
  type Nav,
  navReduce,
  parseAccelerator,
} from "./menuModel";

/** What the hook reads and drives in the menu bar. It may change every render; the hook reads the latest. */
export type MenuControls = {
  live: RefObject<{ table: MenuDto[]; state: MenuStateDto | null; nav: Nav | null }>;
  root: RefObject<HTMLDivElement | null>;
  setNav: Dispatch<SetStateAction<Nav | null>>;
  setShowMnemonics: (show: boolean) => void;
  open: (top: number, kbd: boolean) => void;
  close: (restore: boolean) => void;
  run: (id: string) => void;
  refresh: () => void;
  remember: () => void;
  hoverAt: (target: Element) => void;
};

function inFocusMode(): boolean {
  return document.querySelector('[data-focus="on"]') !== null;
}

function swallow(e: Event) {
  e.preventDefault();
  e.stopPropagation();
}

/**
 * Window-level keys for the menu bar: Alt, mnemonics, F10, the keyboard walk of an open menu, the
 * accelerators of the table, and the pointer taking over. Subscribes once.
 */
export function useMenuShortcuts(controls: MenuControls) {
  const latest = useRef(controls);
  latest.current = controls;

  useEffect(() => {
    let altAlone = false;
    let pointer: { x: number; y: number } | null = null;

    const activate = () => {
      const { remember, refresh, setNav } = latest.current;
      remember();
      refresh();
      setNav({ top: 0, open: false, item: 0, sub: null, kbd: true });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const c = latest.current;
      const { table, state, nav: cur } = c.live.current;
      if (e.key === "Alt") {
        altAlone = !e.repeat && !e.ctrlKey && !e.shiftKey && !e.metaKey;
        return;
      }
      altAlone = false;
      if (dialogIsOpen() || inFocusMode() || table.length === 0) return;

      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const at = table.findIndex((m) => mnemonicOf(m.label) === e.key.toLowerCase());
        if (at >= 0) {
          swallow(e);
          c.setShowMnemonics(true);
          c.open(at, true);
          return;
        }
      }
      if (e.key === "F10" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
        swallow(e);
        if (cur) c.close(true);
        else activate();
        return;
      }
      if (!cur) return;

      const entries = entriesOf(table[cur.top] ?? { label: "", rows: [] }, state);
      const out = navReduce(cur, e, { entries, topCount: table.length });
      if (out.kind === "pass") return;
      if (out.kind === "close") {
        if (out.swallow) swallow(e);
        c.close(out.restore);
        return;
      }
      swallow(e);
      if (out.kind === "go") {
        if (out.refresh) c.refresh();
        c.setNav(out.nav);
      } else if (out.kind === "run") c.run(out.id);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return;
      const c = latest.current;
      const alone = altAlone;
      altAlone = false;
      if (!alone || dialogIsOpen() || inFocusMode() || c.live.current.table.length === 0) return;
      e.preventDefault();
      if (c.live.current.nav) c.close(true);
      else {
        c.setShowMnemonics(true);
        activate();
      }
    };

    // The shortcuts of the table. The editor and fields get the key first.
    const onShortcut = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const { live, close } = latest.current;
      const dialogUp = dialogIsOpen();
      for (const { item } of flatItems(live.current.table)) {
        if (!item.accelerator || item.native) continue;
        if (!matchesAccelerator(parseAccelerator(item.accelerator), e)) continue;
        if (fieldKeepsKey(item.id, e.target)) return;
        e.preventDefault();
        if (dialogUp && item.needsProject) return;
        if (live.current.nav) close(false);
        void commands.menuInvoke(item.id).catch(() => {});
        return;
      }
    };

    // The pointer takes over from the keyboard on a press or a real move. A browser may also fire
    // mouseenter at a parked pointer when a menu opens under it, which must not steer the menu.
    const takeOver = () => latest.current.setNav((n) => (n?.kbd ? { ...n, kbd: false } : n));
    const onPointer = (e: MouseEvent) => {
      altAlone = false;
      const { live, root, close } = latest.current;
      if (!live.current.nav) return;
      if (!root.current?.contains(e.target as Node)) close(false);
      else takeOver();
    };
    const onMove = (e: MouseEvent) => {
      const { live, root } = latest.current;
      const moved = pointer === null || pointer.x !== e.clientX || pointer.y !== e.clientY;
      pointer = { x: e.clientX, y: e.clientY };
      if (!moved || !live.current.nav?.kbd || !root.current?.contains(e.target as Node)) return;
      takeOver();
      latest.current.hoverAt(e.target as Element);
    };
    const onBlur = () => {
      altAlone = false;
      const { live, close } = latest.current;
      if (live.current.nav) close(false);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("keydown", onShortcut);
    window.addEventListener("mousedown", onPointer, true);
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("keydown", onShortcut);
      window.removeEventListener("mousedown", onPointer, true);
      window.removeEventListener("mousemove", onMove, true);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
