import { useCallback, useEffect, useRef, useState } from "react";
import { commands } from "./bindings";

/** How long the "Esc to leave focus mode" hint stays before it fades. */
export const HINT_MS = 3000;

export type FocusMode = {
  focused: boolean;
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
  const now = useRef(false);
  /** True while a request to enter is on its way, so an unmount then still leaves full screen. */
  const entering = useRef(false);
  /** Only the latest request may change the state, so a quick F11 twice cannot cross over. */
  const ticket = useRef(0);
  const hold = useRef({ onEntered, onFailure, onLeft });
  hold.current = { onEntered, onFailure, onLeft };

  const set = useCallback(async (next: boolean) => {
    if (next === now.current) return;
    const mine = ++ticket.current;
    entering.current = next;
    try {
      await commands.focusModeSet(next);
    } catch (error) {
      if (mine === ticket.current) {
        entering.current = false;
        hold.current.onFailure?.(error);
      }
      return;
    }
    if (mine === ticket.current) entering.current = false;
    if (mine !== ticket.current) return;
    now.current = next;
    setFocused(next);
    setHint(next);
    if (next) hold.current.onEntered();
    else hold.current.onLeft?.();
  }, []);

  const toggle = useCallback(() => void set(!now.current), [set]);
  const leave = useCallback(() => void set(false), [set]);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    if (!focused) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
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

  return { focused, hint, toggle, leave };
}
