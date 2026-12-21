import { afterEach, expect, test } from "vitest";
import { focusOwnsEscape } from "../../../packages/react/src/help-mode/escape.ts";

afterEach(() => {
  document.body.replaceChildren();
});

function button(parent: Element): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = "Item";
  parent.append(el);
  return el;
}

test("an open menu, listbox, or modal dialog owns Escape", () => {
  const menu = document.createElement("div");
  menu.setAttribute("role", "menu");
  document.body.append(menu);
  expect(focusOwnsEscape(button(menu))).toBe(true);

  const listbox = document.createElement("div");
  listbox.setAttribute("role", "listbox");
  document.body.append(listbox);
  expect(focusOwnsEscape(button(listbox))).toBe(true);

  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  document.body.append(dialog);
  expect(focusOwnsEscape(button(dialog))).toBe(true);
});

test("a combobox popup owns Escape only while that popup is open", () => {
  const popup = document.createElement("div");
  popup.id = "choices";
  const box = document.createElement("input");
  box.setAttribute("role", "combobox");
  box.setAttribute("aria-expanded", "true");
  box.setAttribute("aria-controls", "choices");
  document.body.append(box, popup);
  const item = button(popup);
  expect(focusOwnsEscape(item)).toBe(true);
  expect(focusOwnsEscape(box)).toBe(false);

  box.setAttribute("aria-expanded", "false");
  expect(focusOwnsEscape(item)).toBe(false);
});

test("a hidden menu does not own Escape", () => {
  const menu = document.createElement("div");
  menu.setAttribute("role", "menu");
  menu.setAttribute("hidden", "");
  document.body.append(menu);
  expect(focusOwnsEscape(button(menu))).toBe(false);
});

test("docent UI does not own Escape, and a dialog around it still does", () => {
  const panel = document.createElement("aside");
  panel.setAttribute("data-docent-ui", "");
  document.body.append(panel);
  expect(focusOwnsEscape(button(panel))).toBe(false);

  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  const index = document.createElement("section");
  index.setAttribute("data-docent-ui", "");
  dialog.append(index);
  document.body.append(dialog);
  expect(focusOwnsEscape(button(index))).toBe(true);
});
