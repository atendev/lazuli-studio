import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect } from "react";
import { isMac, keyCaps, type ShortcutRow, shortcutGroups, spoken } from "./shortcutHelp";

const MAC = isMac();

function Keys({ row }: { row: ShortcutRow }) {
  const [first, last] = row.keys;
  const lead = keyCaps(first ?? "", MAC);
  return (
    <span className="keys" role="img" aria-label={spoken(row, MAC)}>
      {lead.map((cap) => (
        <kbd key={cap}>{cap}</kbd>
      ))}
      {row.joiner && last ? (
        <>
          <span className="joiner">{row.joiner}</span>
          <kbd>{keyCaps(last, MAC).slice(-1)[0]}</kbd>
        </>
      ) : null}
    </span>
  );
}

/** The Keyboard Shortcuts window's content, shown at the `/shortcuts` route. Escape closes it. */
export function ShortcutHelp() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void getCurrentWindow().close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="shortcuts">
      <h1>Formatting</h1>
      <p className="note">
        Select text first. Press a key again to take the mark off. Every command is one step of
        Undo.
      </p>
      {shortcutGroups().map((group) => (
        <section key={group.id} aria-labelledby={`sc-${group.id}`}>
          <h2 id={`sc-${group.id}`}>{group.title}</h2>
          {group.note ? <p className="note">{group.note}</p> : null}
          <ul>
            {group.rows.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                <Keys row={row} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
