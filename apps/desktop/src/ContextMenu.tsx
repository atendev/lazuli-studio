import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MenuChoice } from "./BinderRows";
import { fitContextMenu, stepEnabled, typeAhead } from "./contextMenuModel";
import "./menu.css";

type Props = {
  x: number;
  y: number;
  items: MenuChoice[];
  /** Opened from the keyboard: the first choice is highlighted at once. */
  keyboard: boolean;
  /** (x, y) is the menu's top right corner instead of its top left. */
  alignEnd?: boolean;
  /** `restore` asks the caller to give the focus back to what opened the menu. */
  onClose: (restore: boolean) => void;
};

const tokenPx = (name: string) =>
  Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));

/**
 * A context menu fitted inside the window. The focus moves into it, Up, Down, Home, End and letters move
 * the one highlight, Enter or Space runs a choice, and Escape or a choice hands the focus back.
 */
export function ContextMenu({ x, y, items, keyboard, alignEnd, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const pointerAt = useRef("");
  const disabled = items.map((i) => i.disabled === true);
  const first = stepEnabled(disabled, -1, 1);
  const [active, setActive] = useState<number | null>(keyboard && first >= 0 ? first : null);
  const choices = () => [...(box.current?.querySelectorAll<HTMLElement>("button") ?? [])];

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const at = fitContextMenu(
      { x: alignEnd ? x - el.offsetWidth : x, y },
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
      tokenPx("--lz-space-3"),
    );
    el.style.left = `${at.left}px`;
    el.style.top = `${at.top}px`;
    el.style.maxHeight = `${at.maxHeight}px`;
    (choices()[first] ?? el).focus({ preventScroll: true });
  }, [x, y, first, alignEnd]);

  useEffect(() => {
    const away = (e: Event) => {
      if (e.target instanceof Node && box.current?.contains(e.target)) return;
      onClose(false);
    };
    const scrolled = (e: Event) => {
      if (e.target instanceof Element) away(e);
    };
    const quiet = () => onClose(false);
    window.addEventListener("resize", quiet);
    window.addEventListener("blur", quiet);
    window.addEventListener("scroll", scrolled, true);
    window.addEventListener("contextmenu", away, true);
    return () => {
      window.removeEventListener("resize", quiet);
      window.removeEventListener("blur", quiet);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("contextmenu", away, true);
    };
  }, [onClose]);

  const current = () => choices().indexOf(document.activeElement as HTMLElement);
  const go = (i: number) => {
    if (i < 0) return;
    setActive(i);
    choices()[i]?.focus({ preventScroll: true });
    choices()[i]?.scrollIntoView({ block: "nearest" });
  };

  function onKeyDown(e: React.KeyboardEvent) {
    const at = current();
    if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();
    if (e.key === "ArrowDown") go(stepEnabled(disabled, at, 1));
    else if (e.key === "ArrowUp") go(stepEnabled(disabled, Math.max(at, 0), -1));
    else if (e.key === "Home") go(stepEnabled(disabled, -1, 1));
    else if (e.key === "End") go(stepEnabled(disabled, 0, -1));
    else if (e.key === "Escape" || e.key === "Tab") onClose(true);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ")
      go(typeAhead(items, at, e.key));
    else return;
    e.preventDefault();
  }

  return (
    <div
      ref={box}
      className="menu ctx"
      role="menu"
      tabIndex={-1}
      style={{ left: x, top: y }}
      onKeyDown={onKeyDown}
      onPointerLeave={() => setActive(null)}
    >
      {items.map((item, i) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          tabIndex={-1}
          aria-disabled={item.disabled || undefined}
          data-active={active === i || undefined}
          onPointerMove={(e) => {
            const at = `${e.clientX},${e.clientY}`;
            if (at === pointerAt.current) return;
            pointerAt.current = at;
            if (item.disabled) setActive(null);
            else if (active !== i) go(i);
          }}
          onClick={(e) => {
            if (item.disabled) return e.stopPropagation();
            onClose(true);
            item.run();
          }}
        >
          {item.label}
          {item.hint ? <kbd>{item.hint}</kbd> : null}
        </button>
      ))}
    </div>
  );
}
