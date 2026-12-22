import { afterEach, beforeEach, expect, test } from "vitest";
import { placeScopeIndex } from "../../../packages/core/src/index.ts";

beforeEach(() => {
  document.body.replaceChildren();
  document.body.style.margin = "0";
});

afterEach(() => {
  document.body.replaceChildren();
});

/** A 300 × 200 positioned dialog with buttons in the corners named. */
function dialog(
  corners: readonly (
    | "bottom-right"
    | "bottom-left"
    | "top-right"
    | "top-left"
  )[],
  dir: "ltr" | "rtl" = "ltr",
): { scope: HTMLElement; index: HTMLElement } {
  const scope = document.createElement("div");
  scope.setAttribute("role", "dialog");
  scope.dir = dir;
  Object.assign(scope.style, {
    position: "fixed",
    left: "40px",
    top: "40px",
    width: "300px",
    height: "200px",
    margin: "0",
    padding: "0",
    border: "0",
  });
  for (const corner of corners) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = corner;
    const [block, inline] = corner.split("-");
    Object.assign(button.style, {
      position: "absolute",
      width: "90px",
      height: "30px",
      margin: "0",
      [block === "bottom" ? "bottom" : "top"]: "4px",
      [inline === "right" ? "right" : "left"]: "4px",
    });
    scope.append(button);
  }
  const index = document.createElement("div");
  index.setAttribute("data-docent-ui", "");
  index.setAttribute("data-docent-host", "scope-index");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.setAttribute("data-docent-action", "disclose");
  toggle.setAttribute("aria-expanded", "false");
  toggle.textContent = "Help";
  Object.assign(toggle.style, { width: "60px", height: "40px", margin: "0" });
  index.append(toggle);
  scope.append(index);
  document.body.append(scope);
  return { scope, index };
}

function where(scope: HTMLElement, index: HTMLElement): string {
  if (index.style.position === "sticky") return "row";
  const s = scope.getBoundingClientRect();
  const r = index.getBoundingClientRect();
  const block = Math.abs(r.bottom - s.bottom) < 1 ? "bottom" : "top";
  const inline = Math.abs(r.right - s.right) < 1 ? "right" : "left";
  return `${block}-${inline}`;
}

test("an empty dialog keeps the index in the inline-end bottom corner", () => {
  const { scope, index } = dialog([]);
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("bottom-right");
});

test("the index skips corners that cover the dialog's controls", () => {
  const one = dialog(["bottom-right"]);
  placeScopeIndex(one.index, one.scope);
  expect(where(one.scope, one.index)).toBe("bottom-left");

  document.body.replaceChildren();
  const two = dialog(["bottom-right", "bottom-left"]);
  placeScopeIndex(two.index, two.scope);
  expect(where(two.scope, two.index)).toBe("top-right");

  document.body.replaceChildren();
  const three = dialog(["bottom-right", "bottom-left", "top-right"]);
  placeScopeIndex(three.index, three.scope);
  expect(where(three.scope, three.index)).toBe("top-left");
});

test("with every corner taken the index gets its own row, and leaves it when one frees up", () => {
  const { scope, index } = dialog([
    "bottom-right",
    "bottom-left",
    "top-right",
    "top-left",
  ]);
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("row");

  scope.querySelector("button")?.remove();
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("bottom-right");
});

test("right to left, the first choice is the bottom-left corner", () => {
  const { scope, index } = dialog([], "rtl");
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("bottom-left");
});

test("an open index stays where it is", () => {
  const { scope, index } = dialog([]);
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("bottom-right");
  index
    .querySelector("[data-docent-action='disclose']")
    ?.setAttribute("aria-expanded", "true");
  const blocker = document.createElement("button");
  blocker.textContent = "late";
  Object.assign(blocker.style, {
    position: "absolute",
    right: "4px",
    bottom: "4px",
    width: "90px",
    height: "30px",
  });
  scope.prepend(blocker);
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("bottom-right");
});

test("a static scope always gets the row", () => {
  const { scope, index } = dialog([]);
  scope.style.position = "static";
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("row");
});

test("re-placing the row keeps a dialog scrolled to its end where it was", () => {
  const { scope, index } = dialog([
    "bottom-right",
    "bottom-left",
    "top-right",
    "top-left",
  ]);
  scope.style.overflow = "auto";
  const tall = document.createElement("div");
  tall.style.blockSize = "600px";
  scope.prepend(tall);
  placeScopeIndex(index, scope);
  expect(where(scope, index)).toBe("row");
  scope.scrollTop = scope.scrollHeight;
  const end = scope.scrollTop;
  expect(end).toBeGreaterThan(400);
  placeScopeIndex(index, scope);
  expect(scope.scrollTop).toBe(end);
});
