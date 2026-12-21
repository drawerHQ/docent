import { afterEach, beforeEach, expect, test } from "vitest";
import {
  createHostManager,
  createScopeTracker,
  pinDocentGroup,
} from "../../../packages/core/src/index.ts";
import { ensureScopeIndex } from "../../../packages/dom/src/help-mode/scope-index.ts";
import { clearFixture, mount } from "./helpers.ts";

beforeEach(() => {
  document.body.replaceChildren();
  document.body.style.margin = "0";
});

afterEach(async () => {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
  clearFixture();
  document.body.replaceChildren();
});

function mark(kind: "scope" | "scope-index" | "page"): HTMLElement {
  const el = document.createElement("div");
  el.setAttribute("data-docent-ui", "");
  el.setAttribute("data-docent-host", kind);
  return el;
}

function hostOrder(parent: Element): string[] {
  const order: string[] = [];
  for (const child of parent.children) {
    if (!child.hasAttribute("data-docent-host")) continue;
    order.push(child.getAttribute("data-docent-host") ?? "");
  }
  return order;
}

function watchHostAdds(parent: Node): {
  count: () => number;
  stop: () => void;
} {
  let additions = 0;
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof Element && node.hasAttribute("data-docent-host")) {
          additions += 1;
        }
      }
    }
  });
  observer.observe(parent, { childList: true, subtree: true });
  return {
    count: () => additions,
    stop: () => observer.disconnect(),
  };
}

async function flushMutations(): Promise<void> {
  await new Promise<void>((resolve) => {
    queueMicrotask(resolve);
  });
}

async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

test("a docent sibling does not pull the badge host back to last", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const badge = mark("scope");
  const index = mark("scope-index");
  parent.append(badge);
  pinDocentGroup(parent);
  const watch = watchHostAdds(parent);
  parent.append(index);
  pinDocentGroup(parent);
  await flushMutations();
  expect(watch.count()).toBe(1);
  expect(parent.lastElementChild).toBe(index);
  expect(index.previousElementSibling).toBe(badge);
  watch.stop();
});

test("repeated sync does not move hosts that are already in order", async () => {
  mount(`<dialog id="dlg"><button type="button">x</button></dialog>`);
  const dlg = document.getElementById("dlg");
  if (!(dlg instanceof HTMLDialogElement)) throw new Error("missing dialog");
  dlg.showModal();
  const tracker = createScopeTracker();
  const hosts = createHostManager(document);
  hosts.sync(tracker.update(document));
  const index = mark("scope-index");
  dlg.append(index);
  pinDocentGroup(dlg);
  expect(hostOrder(dlg)).toEqual(["scope", "scope-index"]);

  const watch = watchHostAdds(dlg);
  for (let i = 0; i < 8; i += 1) {
    hosts.sync(tracker.update(document));
    pinDocentGroup(dlg);
  }
  await flushMutations();
  expect(watch.count()).toBe(0);
  expect(dlg.lastElementChild).toBe(index);
  watch.stop();
  hosts.dispose();
  tracker.dispose();
});

test("an app element appended after the hosts moves them once, in order", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const badge = mark("scope");
  const index = mark("scope-index");
  parent.append(badge, index);
  pinDocentGroup(parent);
  const watch = watchHostAdds(parent);
  const app = document.createElement("em");
  app.id = "app-node";
  parent.append(app);
  pinDocentGroup(parent);
  pinDocentGroup(parent);
  await flushMutations();
  expect(watch.count()).toBe(2);
  expect(hostOrder(parent)).toEqual(["scope", "scope-index"]);
  expect(app.nextElementSibling).toBe(badge);
  expect(badge.nextElementSibling).toBe(index);
  watch.stop();
});

test("a container that holds focus is not moved", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const badge = mark("scope");
  const index = mark("scope-index");
  const button = document.createElement("button");
  button.type = "button";
  index.append(button);
  parent.append(badge, index);
  pinDocentGroup(parent);
  button.focus();
  const watch = watchHostAdds(parent);
  const app = document.createElement("em");
  parent.append(app);
  pinDocentGroup(parent);
  await flushMutations();
  expect(watch.count()).toBe(0);
  expect(document.activeElement).toBe(button);
  expect(parent.lastElementChild).toBe(app);
  button.blur();
  pinDocentGroup(parent);
  await flushMutations();
  expect(watch.count()).toBe(2);
  expect(hostOrder(parent)).toEqual(["scope", "scope-index"]);
  expect(parent.lastElementChild).toBe(index);
  watch.stop();
});

test("a Tab keydown defers the group move to the next frame", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const badge = mark("scope");
  const index = mark("scope-index");
  parent.append(badge, index);
  pinDocentGroup(parent);
  const outside = document.createElement("button");
  outside.type = "button";
  parent.prepend(outside);
  outside.focus();
  const app = document.createElement("em");
  const watch = watchHostAdds(parent);
  outside.addEventListener("keydown", () => {
    parent.append(app);
    pinDocentGroup(parent);
  });
  outside.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    }),
  );
  expect(parent.lastElementChild).toBe(app);
  expect(watch.count()).toBe(0);
  await nextFrame();
  expect(watch.count()).toBe(2);
  expect(hostOrder(parent)).toEqual(["scope", "scope-index"]);
  expect(app.nextElementSibling).toBe(badge);
  watch.stop();
});

test("a Tab keydown does not move the container that receives focus", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const badge = mark("scope");
  const index = mark("scope-index");
  const button = document.createElement("button");
  button.type = "button";
  index.append(button);
  parent.append(badge, index);
  pinDocentGroup(parent);
  const outside = document.createElement("button");
  outside.type = "button";
  parent.prepend(outside);
  outside.focus();
  const app = document.createElement("em");
  const watch = watchHostAdds(parent);
  outside.addEventListener("keydown", () => {
    parent.append(app);
    button.focus();
    pinDocentGroup(parent);
  });
  outside.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    }),
  );
  await nextFrame();
  expect(watch.count()).toBe(0);
  expect(document.activeElement).toBe(button);
  expect(parent.lastElementChild).toBe(app);
  expect(hostOrder(parent)).toEqual(["scope", "scope-index"]);
  watch.stop();
});

test("a focused scope index stays outside until blur", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const slot = ensureScopeIndex(parent);
  const button = document.createElement("button");
  button.type = "button";
  slot.element.append(button);
  // Moving an already-focused container blurs it in these engines, so focus it after the move.
  document.body.append(slot.element);
  button.focus();
  expect(document.activeElement).toBe(button);
  await flushMutations();
  expect(document.activeElement).toBe(button);
  expect(slot.element.parentElement).toBe(document.body);
  button.blur();
  await flushMutations();
  expect(slot.element.parentElement).toBe(parent);
  slot.dispose();
});

test("a focused scope index returns on the next Tab frame", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const slot = ensureScopeIndex(parent);
  const button = document.createElement("button");
  button.type = "button";
  slot.element.append(button);
  document.body.append(slot.element);
  button.focus();
  await flushMutations();
  expect(slot.element.parentElement).toBe(document.body);
  expect(document.activeElement).toBe(button);
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
  );
  await nextFrame();
  expect(slot.element.parentElement).toBe(parent);
  // Chromium, Firefox, and WebKit blur a focused element when its container is appended, so focus does not survive the return.
  slot.dispose();
});
