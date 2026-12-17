import { useEffect, useState } from "react";
import logoUrl from "../../../design-system/logo/lazuli-logo.svg";
import { commands } from "./bindings";
import { useCloseOnEscape } from "./TitleBar";
import "./about.css";

/** The About window's content, shown at the `/about` route in a small window of its own. */
export function About() {
  const [version, setVersion] = useState<string | null>(null);
  useCloseOnEscape();

  useEffect(() => {
    commands.appVersion().then(setVersion, () => setVersion(null));
  }, []);

  return (
    <main className="about">
      <img className="logo" src={logoUrl} alt="" />
      <h1>Lazuli</h1>
      <p className="ver" data-testid="version">
        {version ? `Version ${version}` : " "}
      </p>
      <p className="desc">A writing app for long manuscripts, built on plain Markdown files.</p>
      <p className="lic">Released under the MIT licence.</p>
    </main>
  );
}
