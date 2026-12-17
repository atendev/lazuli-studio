import { type RefObject, useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const stack: symbol[] = [];

function tabStops(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.getClientRects().length > 0,
  );
}

/**
 * Keeps focus inside a `Modal` while it is open. Tab wraps, Escape cancels wherever focus is, focus
 * moves into the dialog on open and back to the opener on close, and a focused button that becomes
 * disabled hands focus to the dialog instead of dropping it to the page. Only the topmost dialog acts.
 */
export function useModalFocus(ref: RefObject<HTMLElement | null>, onCancel: () => void) {
  const cancel = useRef(onCancel);
  cancel.current = onCancel;

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const id = Symbol("modal");
    stack.push(id);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first =
      root.querySelector<HTMLElement>("[data-autofocus]") ??
      root.querySelector<HTMLElement>("input, button:not([disabled])") ??
      root;
    first.focus();
    if (!root.contains(document.activeElement)) root.focus();

    const top = () => stack[stack.length - 1] === id;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!top()) return;
      if (event.key === "Escape" && !event.isComposing) {
        event.stopPropagation();
        cancel.current();
        return;
      }
      if (event.key !== "Tab") return;
      const stops = tabStops(root);
      const firstStop = stops[0];
      const lastStop = stops[stops.length - 1];
      if (!firstStop || !lastStop) {
        event.preventDefault();
        root.focus();
        return;
      }
      const active = document.activeElement;
      if (!root.contains(active) || active === root) {
        event.preventDefault();
        (event.shiftKey ? lastStop : firstStop).focus();
      } else if (event.shiftKey && active === firstStop) {
        event.preventDefault();
        lastStop.focus();
      } else if (!event.shiftKey && active === lastStop) {
        event.preventDefault();
        firstStop.focus();
      }
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!top() || root.contains(event.target as Node)) return;
      (tabStops(root)[0] ?? root).focus();
    };

    const rescueFocus = () => {
      if (!top()) return;
      const active = document.activeElement;
      const lost = !active || active === document.body || !root.contains(active);
      const disabled = active instanceof HTMLElement && active.matches(":disabled");
      if (lost || disabled) root.focus();
    };
    const observer = new MutationObserver(rescueFocus);
    observer.observe(root, { subtree: true, attributes: true, attributeFilter: ["disabled"] });

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn);
      observer.disconnect();
      stack.splice(stack.indexOf(id), 1);
      if (opener?.isConnected) opener.focus();
    };
  }, [ref]);
}
