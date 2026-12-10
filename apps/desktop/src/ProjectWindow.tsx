import type { ProjectViewDto } from "./bindings";

type Props = { view: ProjectViewDto; binderHidden: boolean };

/** The empty app window: Binder column, breadcrumb strip, editor area and status bar. */
export function ProjectWindow({ view, binderHidden }: Props) {
  return (
    <div className="window" data-project={view.name}>
      <div className="shell">
        {binderHidden ? null : (
          <aside className="binder" aria-label="Binder">
            <div className="ph-label">Binder</div>
            <div className="ph-note">Items appear here.</div>
          </aside>
        )}
        <main className="editor">
          <div className="crumb">
            <span className="ph-note">No Document open</span>
          </div>
          <div className="pane">
            <p className="empty">Select a Document in the Binder to start writing.</p>
          </div>
        </main>
      </div>
      <footer className="status">
        <span>0 words</span>
        <span>Saved</span>
      </footer>
    </div>
  );
}
