import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../../design-system/tokens.css";
import { preloadLatinFonts } from "./fonts";
import "./styles.css";
import { App } from "./App";

preloadLatinFonts();

const root = document.getElementById("root");
if (!root) {
  throw new Error("missing #root element");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
