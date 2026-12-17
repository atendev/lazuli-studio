import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useEffect, useRef, useState } from "react";
import { commands } from "./bindings";

/** How long the "Esc to leave focus mode" hint stays before it fades. */
export const HINT_MS = 3000;

/** How long the window must stay still after a change before the text column is let go. */
export const SETTLE_MS = 250;
/** The longest the text column stays pinned, whatever the window does. */
const PIN_MAX_MS = 1500;

export type FocusMode = {
  focused: boolean;
  /** The text column's width in px while the window changes size, so the text wraps only once. */
  pin: number | null;
  /** False once the hint has faded. It shows again on every entry. */
  hint: boolean;
  toggle: () => void;
  leave: () => void;
};

/**
 * Focus mode for one window. The window goes full screen through the shell and the layout drops
 * everything but the text. The editor is never remounted, so the cursor, scroll position and undo
 * history stay. Escape leaves unless something else (the find card, a dialog) used the key first.
 */
export function useFocusMode(
  onEntered: () => void,
  onFailure?: (error: unknown) => void,
  onLeft?: () => void,
): FocusMode {
  const [focused, setFocused] = useState(false);
  const [hint, setHint] = useState(false);
  const [pin, setPin] = useState<number | null>(null);
  const now = useRef(false);
  /** True while a request to enter is on its way, so an unmount then still leaves full screen. */
  const entering = useRef(false);
  /** True while any request, to enter or to leave, is on its way. */
  const busy = useRef(false);
  /** Only the latest request may change the state, so a quick F11 twice cannot cross over. */
  const ticket = useRef(0);
  const hold = useRef({ onEntered, onFailure, onLeft });
  hold.current = { onEntered, onFailure, onLeft };

  const set = useCallback(async (next: boolean) => {
    if (next === now.current) return;
    const mine = ++ticket.current;
    entering.current = next;
    busy.current = true;
    setPin(columnWidth());
    try {
      await commands.focusModeSet(next);
    } catch (error) {
      if (mine === ticket.current) {
        entering.current = false;
        busy.current = false;
        setPin(null);
        hold.current.onFailure?.(error);
      }
      return;
    }
    if (mine === ticket.current) {
      entering.current = false;
      busy.current = false;
    }
    if (mine !== ticket.current) return;
    now.current = next;
    setFocused(next);
    setHint(next);
    if (next) hold.current.onEntered();
    else hold.current.onLeft?.();
  }, []);

  const toggle = useCallback(() => void set(!now.current), [set]);
  const leave = useCallback(() => void set(false), [set]);

  /** Held while the layout and the window both change; released once the window has been still. */
  useEffect(() => {
    if (pin === null) return;
    let settle = setTimeout(() => setPin(null), SETTLE_MS);
    const cap = setTimeout(() => setPin(null), PIN_MAX_MS);
    const rearm = () => {
      clearTimeout(settle);
      settle = setTimeout(() => setPin(null), SETTLE_MS);
    };
    window.addEventListener("resize", rearm);
    return () => {
      clearTimeout(settle);
      clearTimeout(cap);
      window.removeEventListener("resize", rearm);
    };
  }, [pin, focused]);

  /** Another way out of full screen (the window manager, a double click) also leaves focus mode. */
  useEffect(() => {
    if (!focused) return;
    let live = true;
    let sawFullScreen = false;
    let off: (() => void) | undefined;
    const check = async (win: ReturnType<typeof getCurrentWindow>) => {
      const full = await win.isFullscreen();
      if (!live || busy.current || !now.current) return;
      if (full) sawFullScreen = true;
      else if (sawFullScreen) {
        now.current = false;
        ticket.current++;
        setFocused(false);
        setHint(false);
        hold.current.onLeft?.();
      }
    };
    void (async () => {
      const win = getCurrentWindow();
      const unlisten = await win.onResized(() => void check(win).catch(() => {}));
      if (live) off = unlisten;
      else unlisten();
      await check(win);
    })().catch(() => {});
    return () => {
      live = false;
      off?.();
    };
  }, [focused]);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    if (!focused) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.isComposing || event.keyCode === 229) return;
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused, leave]);

  // A window that stops showing its Project (or closes) must not stay full screen.
  useEffect(
    () => () => {
      if (now.current || entering.current) void commands.focusModeSet(false).catch(() => {});
    },
    [],
  );

  return { focused, pin, hint, toggle, leave };
}

/** The width of the text column now, for pinning it across a change of layout. */
function columnWidth(): number | null {
  const content = document.querySelector<HTMLElement>(".cm-content");
  return content ? Math.round(content.getBoundingClientRect().width) : null;
}
