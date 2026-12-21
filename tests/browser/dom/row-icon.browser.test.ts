import { defineHelp } from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  createHelp,
  defineElements,
  type Help,
} from "../../../packages/dom/src/index.ts";

const helps: Help[] = [];
const nodes: HTMLElement[] = [];

afterEach(() => {
  for (const help of helps) help.destroy();
  helps.length = 0;
  for (const node of nodes) node.remove();
  nodes.length = 0;
});

function control(id: string): void {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("data-help", id);
  el.textContent = id;
  document.body.append(el);
  nodes.push(el);
}

function mount(prefix: string, icon?: (name: string) => Node | null) {
  const help = createHelp({
    content: defineHelp({
      alpha: { title: "Alpha", summary: "Has an icon", icon: "star" },
      beta: { title: "Beta", summary: "No icon" },
      gamma: { title: "Gamma", summary: "Unknown icon", icon: "missing" },
    }),
    prefetch: "none",
    initial: { mode: "docked" },
    ...(icon ? { icon } : {}),
  });
  helps.push(help);
  defineElements(help, { prefix });
  const button = document.createElement(`${prefix}-button`);
  button.textContent = "Help";
  const panel = document.createElement(`${prefix}-panel`);
  const overlay = document.createElement(`${prefix}-overlay`);
  document.body.append(button, panel, overlay);
  nodes.push(button, panel, overlay);
  for (const id of ["alpha", "beta", "gamma"]) control(id);
  return { help, panel };
}

function iconIn(panel: HTMLElement, id: string): Element | null {
  return panel.querySelector(
    `[data-docent-part='row'][data-docent-id='${id}'] [data-docent-part='row-icon']`,
  );
}

test("a row draws its entry's icon once, with the icon option", async () => {
  const asked: string[] = [];
  const { help, panel } = mount("di1", (name) => {
    asked.push(name);
    if (name !== "star") return null;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("data-icon", "star");
    return svg;
  });
  help.open();
  await expect.poll(() => iconIn(panel, "alpha")).toBeTruthy();
  const icon = iconIn(panel, "alpha");
  expect(icon?.getAttribute("aria-hidden")).toBe("true");
  const svg = icon?.querySelector("[data-icon='star']");
  expect(svg).toBeTruthy();
  // A name the app does not draw leaves an empty slot, which the theme hides.
  expect(iconIn(panel, "gamma")?.childNodes.length).toBe(0);
  expect(iconIn(panel, "beta")).toBeNull();
  // Later snapshots keep the same icon node instead of drawing it again.
  const starCalls = asked.filter((name) => name === "star").length;
  control("alpha");
  await expect
    .poll(() => panel.querySelector("[data-docent-part='row-count']"))
    .toBeTruthy();
  expect(iconIn(panel, "alpha")?.querySelector("[data-icon='star']")).toBe(svg);
  expect(asked.filter((name) => name === "star").length).toBe(starCalls);
});

test("without the icon option no row has an icon slot", async () => {
  const { help, panel } = mount("di2");
  help.open();
  await expect
    .poll(() => panel.querySelectorAll("[data-docent-part='row']").length)
    .toBe(3);
  expect(panel.querySelector("[data-docent-part='row-icon']")).toBeNull();
});
