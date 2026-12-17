import logoUrl from "../../../design-system/logo/lazuli-logo.svg";
import "./startScreen.css";

/** The last folder of a path, and the folder that holds it. */
export function splitPath(path: string): { name: string; parent: string } {
  const trimmed = path.replace(/[\\/]+$/, "");
  const cut = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  return cut < 0
    ? { name: trimmed, parent: "" }
    : { name: trimmed.slice(cut + 1), parent: trimmed.slice(0, cut) };
}

type Props = {
  recent: string[];
  onNew: () => void;
  onOpen: () => void;
  onOpenRecent: (path: string) => void;
};

/** The start screen, layout A: actions on the sidebar-toned left, recent Projects on the page. */
export function StartScreen({ recent, onNew, onOpen, onOpenRecent }: Props) {
  return (
    <div className="start">
      <section className="s-left">
        <img className="logo" src={logoUrl} alt="" />
        <h1>Lazuli</h1>
        <p className="tag">Long-form writing in plain Markdown files.</p>
        <div className="s-actions">
          <button type="button" className="btn primary lg" onClick={onNew}>
            New project…
          </button>
          <button type="button" className="btn secondary lg" onClick={onOpen}>
            Open project…
          </button>
        </div>
      </section>
      <section className="s-right">
        <h2>Recent projects</h2>
        {recent.length === 0 ? (
          <p className="empty-recent">No projects yet. Start with New project…</p>
        ) : (
          <ul className="rlist">
            {recent.map((path) => {
              const { name, parent } = splitPath(path);
              return (
                <li key={path}>
                  <button
                    type="button"
                    className="rrow"
                    title={path}
                    onClick={() => onOpenRecent(path)}
                  >
                    <span className="rname">{name}</span>
                    <span className="rpath">{parent}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
