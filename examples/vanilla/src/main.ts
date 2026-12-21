import { createHelp, defineElements } from "@drawerhq/docent-dom";
import articles from "./help/articles";
import registry from "./help/registry";
import {
  archiveLines,
  inboxLines,
  type Slip,
  seed,
  untitled,
  visibleSlips,
} from "./slips";
import "@drawerhq/docent-theme/theme.css";
import "./app.css";

type Density = "comfortable" | "compact";

const root = document.querySelector("#app");
if (!(root instanceof HTMLElement)) throw new Error("Missing #app");
const app = root;

let inbox: Slip[] = seed(inboxLines, "n");
let archive: Slip[] = seed(archiveLines, "a");
let query = "";
let density: Density = "comfortable";
let confirm = false;
let nextId = 10;

const dialog = document.createElement("dialog");
dialog.setAttribute("aria-labelledby", "slips-settings-title");
const dialogTitle = document.createElement("h2");
dialogTitle.id = "slips-settings-title";
dialogTitle.textContent = "Settings";

const densityLabel = document.createElement("label");
densityLabel.append("Density");
const densitySelect = document.createElement("select");
densitySelect.setAttribute("data-help", "slips.density");
for (const [value, label] of [
  ["comfortable", "Comfortable"],
  ["compact", "Compact"],
] as const) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  densitySelect.append(option);
}
densityLabel.append(densitySelect);

const confirmLabel = document.createElement("label");
const confirmBox = document.createElement("input");
confirmBox.type = "checkbox";
confirmBox.setAttribute("data-help", "slips.confirm");
confirmLabel.append(confirmBox, " Ask before discarding");
const confirmNote = document.createElement("p");
confirmNote.textContent = "Discarding a slip will ask first.";
confirmNote.hidden = true;

const done = document.createElement("button");
done.type = "button";
done.textContent = "Done";
done.addEventListener("click", () => dialog.close());

dialog.append(dialogTitle, densityLabel, confirmLabel, confirmNote, done);

densitySelect.addEventListener("change", () => {
  const value = densitySelect.value;
  if (value === "comfortable" || value === "compact") {
    density = value;
    render();
  }
});
confirmBox.addEventListener("change", () => {
  confirm = confirmBox.checked;
  confirmNote.hidden = !confirm;
});

function viewOf(pathname: string): "inbox" | "archive" {
  return pathname === "/archive" ? "archive" : "inbox";
}

// pushState fires no popstate, so docent hears about in-app navigation
// through adapter.subscribe.
const routeListeners = new Set<() => void>();

function go(href: string): void {
  const next = new URL(href, location.href).pathname;
  if (next === location.pathname) return;
  history.pushState(null, "", next);
  render();
  for (const listener of routeListeners) listener();
}

function render(): void {
  const view = viewOf(location.pathname);
  const slips = view === "archive" ? archive : inbox;
  const shown = visibleSlips(slips, query);

  const wrap = document.createElement("div");
  wrap.className = "slips-main";
  const header = document.createElement("header");
  const title = document.createElement("h1");
  title.textContent = "Slips";

  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Strips");
  nav.append(
    link("/", "Inbox", view === "inbox"),
    link("/archive", "Archive", view === "archive"),
  );

  const help = document.createElement("docent-button");
  help.textContent = "Help";

  const add = document.createElement("button");
  add.type = "button";
  add.textContent = "New note";
  add.setAttribute("data-help", "slips.new");
  add.addEventListener("click", () => {
    nextId += 1;
    const note = {
      id: `u${nextId}`,
      text: untitled(slips),
      pinned: false,
    };
    if (view === "archive") archive = [note, ...archive];
    else inbox = [note, ...inbox];
    render();
  });

  const settings = document.createElement("button");
  settings.type = "button";
  settings.textContent = "Settings";
  settings.setAttribute("data-help", "slips.settings");
  settings.addEventListener("click", () => dialog.showModal());

  header.append(title, nav, help, add, settings);

  const main = document.createElement("main");
  const searchLabel = document.createElement("label");
  searchLabel.append("Search slips");
  const search = document.createElement("input");
  search.type = "search";
  search.value = query;
  search.setAttribute("data-help", "slips.search");
  search.addEventListener("input", () => {
    query = search.value;
    render();
  });
  searchLabel.append(search);
  main.append(searchLabel);

  if (shown.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No slips on this strip match.";
    main.append(empty);
  }

  const list = document.createElement("ul");
  list.className = "slips-list";
  list.dataset.density = density;
  for (const slip of shown) {
    const item = document.createElement("li");
    const text = document.createElement("p");
    text.textContent = slip.text;
    const pin = document.createElement("button");
    pin.type = "button";
    pin.textContent = "Pin";
    pin.setAttribute("data-help", "slips.pin");
    pin.addEventListener("click", () => {
      const update = (items: Slip[]): Slip[] =>
        items.map((item) =>
          item.id === slip.id ? { ...item, pinned: !item.pinned } : item,
        );
      if (view === "archive") archive = update(archive);
      else inbox = update(inbox);
      render();
    });
    item.append(text, pin);
    list.append(item);
  }
  main.append(list);
  wrap.append(header, main);
  app.replaceChildren(wrap);
}

function link(
  href: string,
  label: string,
  current: boolean,
): HTMLAnchorElement {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.textContent = label;
  if (current) anchor.setAttribute("aria-current", "page");
  anchor.addEventListener("click", (event) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    go(href);
  });
  return anchor;
}

const help = createHelp({
  content: registry,
  articles,
  adapter: {
    navigate: go,
    subscribe(onRouteChange) {
      routeListeners.add(onRouteChange);
      return () => routeListeners.delete(onRouteChange);
    },
  },
});
defineElements(help);

const panel = document.createElement("docent-panel");
const overlay = document.createElement("docent-overlay");
document.body.append(dialog, panel, overlay);

window.addEventListener("popstate", () => {
  render();
});
render();
