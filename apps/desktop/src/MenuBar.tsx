import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  commands,
  type MenuDto,
  type MenuItemDto,
  type MenuRowDto,
  type MenuStateDto,
} from "./bindings";
import { dialogIsOpen, useDialogOpen } from "./dialogOpen";
import {
  displayAccelerator,
  fieldKeepsKey,
  flatItems,
  matchesAccelerator,
  mnemonicOf,
  parseAccelerator,
} from "./menuModel";

/** One line of an open menu, or of a submenu. */
type Entry = {
  key: string;
  id: string;
  label: string;
  accel?: string;
  disabled: boolean;
  radio?: boolean;
  checked?: boolean;
  /** Present on a submenu parent. */
  sub?: Entry[];
};

type Nav = {
  top: number;
  open: boolean;
  /** Index among the menu's entries, or -1 while the mouse opened it. */
  item: number;
  sub: number | null;
  /** The keyboard drives it, so DOM focus follows the highlight. */
  kbd: boolean;
};

function itemEntry(
  item: MenuItemDto,
  state: MenuStateDto | null,
  key: string,
  radioOf?: boolean,
): Entry {
  return {
    key,
    id: item.id,
    label: item.label,
    accel: item.accelerator ? displayAccelerator(item.accelerator) : undefined,
    disabled: item.needsProject && !state?.hasProject,
    radio: radioOf,
    checked: radioOf ? state?.theme === item.id.replace("theme_", "") : undefined,
  };
}

/** The choosable entries of one menu, without separators, in order. */
export function entriesOf(menu: MenuDto, state: MenuStateDto | null): Entry[] {
  const out: Entry[] = [];
  for (const row of menu.rows) {
    if (row.kind === "item") out.push(itemEntry(row.item, state, `${menu.label}.${row.item.id}`));
    else if (row.kind === "theme") {
      out.push({
        key: `${menu.label}.${row.label}`,
        id: "",
        label: row.label,
        disabled: false,
        sub: row.items.map((i) => itemEntry(i, state, `${menu.label}.${i.id}`, true)),
      });
    } else if (row.kind === "recent") {
      const recents = state?.recents ?? [];
      out.push({
        key: `${menu.label}.recent`,
        id: "",
        label: row.label,
        disabled: false,
        sub: recents.length
          ? recents.map((label, i) => ({
              key: `${menu.label}.recent.${i}`,
              id: `open_recent:${i}`,
              label,
              disabled: false,
            }))
          : [
              {
                key: `${menu.label}.recent.none`,
                id: "",
                label: "No recent Projects",
                disabled: true,
              },
            ],
      });
    }
  }
  return out;
}

/** Where a separator sits: before the entry with this index. */
function separatorsBefore(rows: MenuRowDto[]): Set<number> {
  const set = new Set<number>();
  let n = 0;
  for (const row of rows) {
    if (row.kind === "separator") set.add(n);
    else n += 1;
  }
  return set;
}

function inFocusMode(): boolean {
  return document.querySelector('[data-focus="on"]') !== null;
}

function Mnemonic({ label, show }: { label: string; show: boolean }) {
  return (
    <>
      <u data-show={show ? "true" : undefined}>{label.slice(0, 1)}</u>
      {label.slice(1)}
    </>
  );
}

/**
 * The File, Edit, View and Help menus in the title bar (Linux and Windows). The table comes from
 * the shell, so the page and the macOS menu share one source. Items run through `menu_invoke`.
 */
export function MenuBar() {
  const [table, setTable] = useState<MenuDto[]>([]);
  const [state, setState] = useState<MenuStateDto | null>(null);
  const [nav, setNav] = useState<Nav | null>(null);
  const [showMnemonics, setShowMnemonics] = useState(false);
  const dialog = useDialogOpen();
  const root = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const pointerAt = useRef<{ x: number; y: number } | null>(null);
  const live = useRef({ table, state, nav });
  live.current = { table, state, nav };

  useEffect(() => {
    let alive = true;
    commands.menuTable().then(
      (t) => alive && Array.isArray(t) && setTable(t),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);

  const refresh = useCallback(() => {
    commands.menuState().then(
      (s) => s && setState(s),
      () => {},
    );
  }, []);

  const remember = useCallback(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !root.current?.contains(active)) returnTo.current = active;
  }, []);

  const close = useCallback((restore: boolean) => {
    const was = live.current.nav;
    setNav(null);
    setShowMnemonics(false);
    if (restore && (was?.kbd || root.current?.contains(document.activeElement))) {
      const back = returnTo.current;
      if (back?.isConnected) back.focus();
    }
  }, []);

  const run = useCallback(
    (id: string) => {
      close(true);
      // Focus is back in the editor or field first, so Cut, Copy and Paste reach it.
      void commands.menuInvoke(id).catch(() => {});
    },
    [close],
  );

  const open = useCallback(
    (top: number, kbd: boolean, item = kbd ? 0 : -1) => {
      remember();
      refresh();
      setNav({ top, open: true, item, sub: null, kbd });
    },
    [refresh, remember],
  );

  const entries = useMemo(
    () => (nav ? entriesOf(table[nav.top] ?? { label: "", rows: [] }, state) : []),
    [nav, table, state],
  );

  // A dialog that opens closes any open menu.
  useEffect(() => {
    if (dialog) close(false);
  }, [dialog, close]);

  // DOM focus follows the keyboard highlight.
  const focusKey = nav?.kbd
    ? !nav.open
      ? `t${nav.top}`
      : nav.sub !== null
        ? `s${nav.top}.${nav.item}.${nav.sub}`
        : `i${nav.top}.${nav.item}`
    : null;
  useEffect(() => {
    if (!focusKey) return;
    root.current?.querySelector<HTMLElement>(`[data-k="${focusKey}"]`)?.focus();
  }, [focusKey]);

  useEffect(() => {
    let altAlone = false;

    const activate = () => {
      remember();
      refresh();
      setNav({ top: 0, open: false, item: 0, sub: null, kbd: true });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const { table: tbl, nav: cur } = live.current;
      if (e.key === "Alt") {
        altAlone = !e.repeat && !e.ctrlKey && !e.shiftKey && !e.metaKey;
        return;
      }
      altAlone = false;
      if (dialogIsOpen() || inFocusMode() || tbl.length === 0) return;

      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const at = tbl.findIndex((m) => mnemonicOf(m.label) === e.key.toLowerCase());
        if (at >= 0) {
          e.preventDefault();
          e.stopPropagation();
          setShowMnemonics(true);
          open(at, true);
          return;
        }
      }
      if (e.key === "F10" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        if (cur) close(true);
        else activate();
        return;
      }
      if (!cur) return;

      const count = entries.length;
      const parent = entries[cur.item];
      const list = cur.sub !== null ? (parent?.sub ?? []) : entries;
      const at = cur.sub !== null ? cur.sub : cur.item;
      const go = (next: Partial<Nav>) => {
        e.preventDefault();
        e.stopPropagation();
        setNav({ ...cur, kbd: true, ...next });
      };
      const wrap = (i: number, n: number) => (n === 0 ? 0 : (i + n) % n);

      switch (e.key) {
        case "ArrowRight":
          if (cur.open && cur.sub === null && parent?.sub) go({ sub: 0 });
          else if (cur.sub === null) go({ top: wrap(cur.top + 1, tbl.length), item: 0 });
          else go({});
          break;
        case "ArrowLeft":
          if (cur.sub !== null) go({ sub: null });
          else go({ top: wrap(cur.top - 1, tbl.length), item: 0 });
          break;
        case "ArrowDown":
          if (!cur.open) {
            refresh();
            go({ open: true, item: 0 });
          } else if (cur.sub !== null) go({ sub: wrap(at + 1, list.length) });
          else go({ item: wrap(at + 1, count) });
          break;
        case "ArrowUp":
          if (!cur.open) {
            refresh();
            go({ open: true, item: Math.max(count - 1, 0) });
          } else if (cur.sub !== null) go({ sub: wrap(at - 1, list.length) });
          else go({ item: wrap(at < 0 ? -1 : at - 1, count) });
          break;
        case "Home":
          if (cur.open) go(cur.sub !== null ? { sub: 0 } : { item: 0 });
          else go({ top: 0 });
          break;
        case "End":
          if (cur.open) go(cur.sub !== null ? { sub: list.length - 1 } : { item: count - 1 });
          else go({ top: tbl.length - 1 });
          break;
        case "Enter":
        case " ": {
          e.preventDefault();
          e.stopPropagation();
          if (!cur.open) {
            refresh();
            setNav({ ...cur, open: true, item: 0, kbd: true });
          } else if (cur.sub === null && parent?.sub) setNav({ ...cur, sub: 0, kbd: true });
          else {
            const entry = list[at];
            if (entry && !entry.disabled && entry.id) run(entry.id);
          }
          break;
        }
        case "Escape":
          e.preventDefault();
          e.stopPropagation();
          if (cur.sub !== null) setNav({ ...cur, sub: null, kbd: true });
          else if (cur.open) setNav({ ...cur, open: false, kbd: true });
          else close(true);
          break;
        case "Tab":
          close(false);
          break;
        default:
          // The menu holds the keyboard while it is open.
          if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault();
            e.stopPropagation();
          }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return;
      const alone = altAlone;
      altAlone = false;
      if (!alone || dialogIsOpen() || inFocusMode() || live.current.table.length === 0) return;
      e.preventDefault();
      if (live.current.nav) close(true);
      else {
        setShowMnemonics(true);
        activate();
      }
    };

    // The shortcuts of the table. The editor and fields get the key first.
    const onShortcut = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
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
    const takeOver = () => setNav((n) => (n?.kbd ? { ...n, kbd: false } : n));
    const onPointer = (e: MouseEvent) => {
      altAlone = false;
      if (!live.current.nav) return;
      if (!root.current?.contains(e.target as Node)) close(false);
      else takeOver();
    };
    const onMove = (e: MouseEvent) => {
      const last = pointerAt.current;
      const moved = last !== null && (last.x !== e.clientX || last.y !== e.clientY);
      pointerAt.current = { x: e.clientX, y: e.clientY };
      if (moved && live.current.nav?.kbd && root.current?.contains(e.target as Node)) takeOver();
    };
    const onBlur = () => {
      altAlone = false;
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
  }, [entries, open, close, run, refresh, remember]);

  const renderEntry = (
    entry: Entry,
    k: string,
    onHover?: () => void,
    onOpenSub?: () => void,
  ): ReactNode => (
    <button
      key={entry.key}
      type="button"
      tabIndex={-1}
      data-k={k}
      role={entry.radio ? "menuitemradio" : "menuitem"}
      {...(entry.radio ? { "aria-checked": entry.checked === true } : {})}
      aria-disabled={entry.disabled || undefined}
      aria-haspopup={entry.sub ? "menu" : undefined}
      aria-expanded={entry.sub ? focusOwner(k, nav) && nav?.sub != null : undefined}
      onMouseEnter={onHover}
      onClick={() => {
        if (entry.disabled) return;
        if (entry.sub) {
          onOpenSub?.();
          return;
        }
        if (entry.id) run(entry.id);
      }}
    >
      <span className="mi-label">
        {entry.radio ? <span className="mi-check" aria-hidden="true" /> : null}
        {entry.label}
      </span>
      {entry.accel ? (
        <kbd>{entry.accel}</kbd>
      ) : entry.sub ? (
        <span aria-hidden="true">›</span>
      ) : null}
    </button>
  );

  return (
    <div
      ref={root}
      className="menubar"
      role="menubar"
      aria-label="Application"
      data-dim={dialog ? "true" : undefined}
      data-mn={showMnemonics ? "true" : undefined}
      onMouseDown={(e) => e.preventDefault()}
    >
      {table.map((menu, top) => {
        const isOpen = nav?.open === true && nav.top === top;
        const rows = menu.rows;
        const seps = separatorsBefore(rows);
        return (
          <div className="tb-menu" role="none" key={menu.label}>
            <button
              type="button"
              tabIndex={-1}
              data-k={`t${top}`}
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              data-open={isOpen ? "true" : undefined}
              onClick={() => {
                if (isOpen) close(false);
                else open(top, false);
              }}
              onMouseEnter={() => {
                if (nav?.open && !nav.kbd && nav.top !== top) open(top, false);
              }}
            >
              <Mnemonic label={menu.label} show={showMnemonics} />
            </button>
            {isOpen ? (
              <div className="menu app" role="menu" aria-label={menu.label}>
                {entries.map((entry, i) => (
                  <div key={entry.key} className="mi-wrap" role="none">
                    {seps.has(i) ? <hr className="mi-sep" /> : null}
                    {renderEntry(
                      entry,
                      `i${top}.${i}`,
                      () => {
                        if (nav && !nav.kbd) setNav({ ...nav, item: i, sub: entry.sub ? 0 : null });
                      },
                      () => {
                        if (nav) setNav({ ...nav, item: i, sub: 0 });
                      },
                    )}
                    {entry.sub && nav?.item === i && nav.sub !== null ? (
                      <div className="menu app sub" role="menu" aria-label={entry.label}>
                        {entry.sub.map((s, j) => renderEntry(s, `s${top}.${i}.${j}`))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function focusOwner(k: string, nav: Nav | null): boolean {
  return nav !== null && k === `i${nav.top}.${nav.item}`;
}
