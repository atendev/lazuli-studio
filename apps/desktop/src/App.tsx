import { useEffect, useState } from "react";
import { commands } from "./bindings";

/** The empty app window. Real screens arrive with the UI tickets. */
export function App() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    commands.appVersion().then(setVersion, () => setVersion(null));
  }, []);

  return (
    <main>
      <h1>Lazuli</h1>
      <p data-testid="version">{version ? `Version ${version}` : "Loading…"}</p>
    </main>
  );
}
