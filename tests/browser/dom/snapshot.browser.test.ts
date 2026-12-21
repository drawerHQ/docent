import { defineHelp } from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  getScreenContext,
  highlightById,
} from "../../../packages/ai/src/index.ts";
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
  for (const node of document.querySelectorAll(
    "[data-docent-ui], [data-docent-part], [data-docent-host]",
  )) {
    node.remove();
  }
});

test("getScreenSnapshot is null until help opens, then highlightById selects the topic", async () => {
  const content = defineHelp({
    alpha: { title: "Alpha title", summary: "A control" },
  });
  const events: {
    name: string;
    props: Readonly<Record<string, string | number>>;
  }[] = [];
  const help = createHelp({
    content,
    prefetch: "none",
    initial: { mode: "docked" },
    adapter: {
      onEvent: (name, props) => {
        events.push({ name, props });
      },
    },
  });
  helps.push(help);
  defineElements(help, { prefix: "snap" });
  const button = document.createElement("snap-button");
  button.textContent = "Help";
  const panel = document.createElement("snap-panel");
  const overlay = document.createElement("snap-overlay");
  const control = document.createElement("button");
  control.type = "button";
  control.setAttribute("data-help", "alpha");
  control.textContent = "Alpha";
  document.body.append(button, panel, overlay, control);
  nodes.push(button, panel, overlay, control);

  expect(help.getScreenSnapshot()).toBeNull();
  const inner = button.querySelector("button");
  if (!(inner instanceof HTMLButtonElement)) {
    throw new Error("missing inner button");
  }
  inner.click();
  await expect
    .poll(() =>
      help
        .getScreenSnapshot()
        ?.rows.some((row) => row.kind === "topic" && row.id === "alpha"),
    )
    .toBe(true);
  const snapshot = help.getScreenSnapshot();
  if (!snapshot) throw new Error("missing snapshot");
  const context = getScreenContext({
    snapshot,
    lookup: (id) => content.get(id),
  });
  expect(context.controls.map((item) => item.title)).toContain("Alpha title");
  expect(highlightById(help, "alpha")).toBe(true);
  expect(events).toEqual([
    { name: "select-topic", props: { id: "alpha", count: 1 } },
  ]);
});
