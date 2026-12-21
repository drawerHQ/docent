import { createHelp, defineElements } from "@drawerhq/docent-dom";
import "@drawerhq/docent-theme/theme.css";
import {
  createRemoteHelp,
  fixtureArticles,
  fixtureHelp,
  initialState,
  remoteArticle,
  withFixtureUi,
} from "./fixture-help";
import "./react-ui.css";

/** Mounts the framework-free help UI for `?ui=dom`. */
export function mountDomHelp(): void {
  const remote = window.location.pathname === "/remote";
  const help = createHelp({
    content: remote ? createRemoteHelp() : fixtureHelp,
    articles: remote ? [...fixtureArticles, remoteArticle] : fixtureArticles,
    adapter: {
      get pathname() {
        return window.location.pathname;
      },
      navigate(href) {
        window.history.pushState(null, "", withFixtureUi(href));
        window.dispatchEvent(new Event("docent-fixture-navigate"));
      },
    },
    initial: initialState(),
  });
  defineElements(help);
  const button = document.createElement("docent-button");
  button.textContent = "Help";
  const panel = document.createElement("docent-panel");
  panel.className = "docent-fixture-panel";
  const overlay = document.createElement("docent-overlay");
  document.body.append(button, panel, overlay);
}
