import { defineHelp } from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  createHelp,
  defineElements,
  type Help,
} from "../../../packages/dom/src/index.ts";

const helps: Help[] = [];

afterEach(() => {
  for (const help of helps) help.destroy();
  helps.length = 0;
  document.body.replaceChildren();
  document.documentElement.style.removeProperty("--docent-badge-size");
});

async function openBadge(size: string | null): Promise<HTMLElement> {
  if (size) {
    document.documentElement.style.setProperty("--docent-badge-size", size);
  } else {
    document.documentElement.style.removeProperty("--docent-badge-size");
  }
  const help = createHelp({
    content: defineHelp({
      sized: { title: "Sized", summary: "Box" },
    }),
    prefetch: "none",
    initial: { mode: "docked" },
  });
  helps.push(help);
  defineElements(help, { prefix: "dbadge" });
  const button = document.createElement("dbadge-button");
  const panel = document.createElement("dbadge-panel");
  const overlay = document.createElement("dbadge-overlay");
  const control = document.createElement("button");
  control.type = "button";
  control.id = "sized";
  control.setAttribute("data-help", "sized");
  control.textContent = "Sized";
  control.style.margin = "120px";
  document.body.append(button, panel, overlay, control);
  const opener = button.querySelector("button");
  if (!(opener instanceof HTMLButtonElement))
    throw new Error("missing help button");
  opener.click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='badge']"))
    .toBeTruthy();
  const found = document.querySelector("[data-docent-part='badge']");
  if (!(found instanceof HTMLElement)) throw new Error("missing badge");
  return found;
}

test("a badge is 24px by default", async () => {
  const el = await openBadge(null);
  expect(el.style.width).toBe("24px");
  expect(el.style.height).toBe("24px");
  expect(el.getBoundingClientRect().width).toBeCloseTo(24, 0);
});

test("a badge follows --docent-badge-size", async () => {
  const el = await openBadge("32px");
  expect(el.style.width).toBe("32px");
  expect(el.style.height).toBe("32px");
  expect(el.getBoundingClientRect().width).toBeCloseTo(32, 0);
});
