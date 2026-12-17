import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { type Entry, type Nav, placeSubmenu } from "./menuModel";

/** How long a row the pointer crosses on its way to an open submenu waits before it takes over. */
const SUBMENU_GRACE_MS = 150;

const tokenPx = (name: string) =>
  Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));

/**
 * What the pointer and the window do to an open menu: hover moves the one highlight, a row crossed on
 * the way to a submenu waits, and the popups are fitted to the window after every render.
 */
export function useMenuPointer({
  live,
  root,
  setNav,
}: {
  live: RefObject<{ nav: Nav | null }>;
  root: RefObject<HTMLDivElement | null>;
  setNav: Dispatch<SetStateAction<Nav | null>>;
}) {
  const timer = useRef<number | undefined>(undefined);
  const cancelGrace = useCallback(() => window.clearTimeout(timer.current), []);
  useEffect(() => cancelGrace, [cancelGrace]);

  const fit = useCallback(() => {
    const scope = root.current;
    const cur = live.current.nav;
    if (!scope || !cur?.open) return;
    const margin = tokenPx("--lz-space-3");
    const popup = scope.querySelector<HTMLElement>(".menu.app:not(.sub)");
    if (popup)
      popup.style.maxHeight = `${window.innerHeight - popup.getBoundingClientRect().top - margin}px`;
    const sub = scope.querySelector<HTMLElement>(".menu.app.sub");
    const row = scope.querySelector<HTMLElement>(`[data-k="i${cur.top}.${cur.item}"]`);
    if (!sub || !row) return;
    const pad = tokenPx("--lz-menu-padding");
    sub.style.maxHeight = `${window.innerHeight - 2 * margin}px`;
    const at = placeSubmenu(
      row.getBoundingClientRect(),
      { width: sub.offsetWidth, height: sub.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
      { margin, gap: pad - 2, pad },
    );
    sub.style.left = `${at.left}px`;
    sub.style.top = `${at.top}px`;
    sub.style.maxHeight = `${at.maxHeight}px`;
  }, []);
  useLayoutEffect(fit);
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit]);

  const hoverRow = (i: number, entry: Entry, takingOver = false) => {
    cancelGrace();
    const cur = live.current.nav;
    if (!cur || (cur.kbd && !takingOver)) return;
    const apply = () =>
      setNav((n) => (n && !n.kbd ? { ...n, item: i, sub: entry.sub ? -1 : null } : n));
    if (!takingOver && cur.sub !== null && cur.item !== i)
      timer.current = window.setTimeout(apply, SUBMENU_GRACE_MS);
    else apply();
  };

  const hoverSubRow = (j: number) => {
    cancelGrace();
    setNav((n) => (n && !n.kbd ? { ...n, sub: j } : n));
  };

  const leave = () => {
    cancelGrace();
    setNav((n) => (n && !n.kbd ? { ...n, item: -1, sub: null } : n));
  };

  return { hoverRow, hoverSubRow, leave, cancelGrace };
}
