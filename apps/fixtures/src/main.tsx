import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { mountDomHelp } from "./dom-ui";
import { mountProbeFromSearch } from "./probe";
import { ReactHelpShell } from "./react-ui";

const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing #root");
}

const ui = new URLSearchParams(window.location.search).get("ui");

createRoot(root).render(
  <StrictMode>
    {ui === "react" ? (
      <ReactHelpShell>
        <App />
      </ReactHelpShell>
    ) : (
      <App />
    )}
  </StrictMode>,
);

if (ui === "dom") {
  mountDomHelp();
} else if (ui !== "react") {
  mountProbeFromSearch(window.location.search);
}
