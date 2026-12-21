import { defineHelp } from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  createHelp,
  defineElements,
  type Help,
} from "../../../packages/dom/src/index.ts";

const helps: Help[] = [];
const nodes: HTMLElement[] = [];

function mount(
  prefix: string,
  ids: readonly string[],
): { help: Help; button: HTMLElement; panel: HTMLElement } {
  const help = createHelp({
    content: defineHelp(
      Object.fromEntries(
        ids.map((id) => [id, { title: id, summary: `Help for ${id}` }]),
      ),
    ),
    prefetch: "none",
    initial: { mode: "docked" },
  });
  helps.push(help);
  defineElements(help, { prefix });
  const button = document.createElement(`${prefix}-button`);
  button.textContent = "Help";
  const panel = document.createElement(`${prefix}-panel`);
  const overlay = document.createElement(`${prefix}-overlay`);
  document.body.append(button, panel, overlay);
  nodes.push(button, panel, overlay);
  return { help, button, panel };
}

function control(id: string): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("data-help", id);
  el.textContent = id;
  document.body.append(el);
  nodes.push(el);
  return el;
}

function innerButton(host: HTMLElement): HTMLButtonElement {
  const button = host.querySelector("button");
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error("missing inner button");
  }
  return button;
}

afterEach(() => {
  for (const help of helps) help.destroy();
  helps.length = 0;
  for (const node of nodes) node.remove();
  nodes.length = 0;
  for (const node of document.querySelectorAll(
    "[data-docent-ui], [data-docent-part], [data-docent-host]",
  )) {
    node.remove();
  }
});

test("a focused row keeps its element when another topic appears", async () => {
  const { button, panel } = mount("d3a", ["alpha", "beta"]);
  control("alpha");
  innerButton(button).click();
  await expect
    .poll(() => panel.querySelectorAll("[data-docent-part='row']").length)
    .toBe(1);
  const row = panel.querySelector("[data-docent-part='row']");
  if (!(row instanceof HTMLButtonElement)) throw new Error("missing row");
  row.focus();
  control("beta");
  await expect
    .poll(() => panel.querySelectorAll("[data-docent-part='row']").length)
    .toBe(2);
  expect(document.activeElement).toBe(row);
});

test("a custom prefix defines working elements", async () => {
  const { help, button, panel } = mount("d3b", ["alpha"]);
  control("alpha");
  expect(button.tagName).toBe("D3B-BUTTON");
  innerButton(button).click();
  await expect
    .poll(() => panel.querySelector("[data-docent-part='panel']"))
    .toBeTruthy();
  expect(help.store.getState().open).toBe(true);
});

test("two instances open and close independently", async () => {
  const first = mount("d3c", ["alpha"]);
  const second = mount("d3d", ["beta"]);
  control("alpha");
  control("beta");
  innerButton(first.button).click();
  await expect
    .poll(() => first.panel.querySelector("[data-docent-part='panel']"))
    .toBeTruthy();
  expect(second.panel.querySelector("[data-docent-part='panel']")).toBeNull();
  expect(second.help.store.getState().open).toBe(false);
  innerButton(second.button).click();
  await expect
    .poll(() => second.panel.querySelector("[data-docent-part='panel']"))
    .toBeTruthy();
  first.help.close();
  await expect
    .poll(() => first.panel.querySelector("[data-docent-part='panel']"))
    .toBeNull();
  expect(second.help.store.getState().open).toBe(true);
  expect(second.panel.querySelector("[data-docent-part='panel']")).toBeTruthy();
});

test("destroy removes docent nodes and description tokens", async () => {
  const { help, button } = mount("d3e", ["alpha"]);
  const tagged = control("alpha");
  innerButton(button).click();
  await expect
    .poll(() => document.querySelector("[data-docent-host='page']"))
    .toBeTruthy();
  tagged.focus();
  await expect
    .poll(() => tagged.getAttribute("aria-describedby") ?? "")
    .not.toBe("");
  const token = tagged.getAttribute("aria-describedby") ?? "";
  help.destroy();
  expect(tagged.getAttribute("aria-describedby") ?? "").not.toContain(token);
  expect(document.querySelector("[data-docent-ui]")).toBeNull();
  expect(document.querySelector("[data-docent-part]")).toBeNull();
  expect(document.querySelector("[data-docent-host]")).toBeNull();
});
