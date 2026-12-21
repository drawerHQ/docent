import { defineHelp } from "@drawerhq/docent-core";
import { expect, test } from "vitest";
import { render } from "vitest-browser-vue";
import { defineComponent, h } from "vue";
import {
  getScreenContext,
  highlightById,
} from "../../../packages/ai/src/index.ts";
import {
  createDocent,
  type DocentApi,
  DocentButton,
  DocentOverlay,
  DocentPanel,
  useDocent,
} from "../../../packages/vue/src/index.ts";

const content = defineHelp({
  alpha: { title: "Alpha title", summary: "A control" },
});

test("useDocent().getScreenSnapshot is null until help opens, then highlightById selects the topic", async () => {
  const events: {
    name: string;
    props: Readonly<Record<string, string | number>>;
  }[] = [];
  let api: DocentApi | undefined;
  const Probe = defineComponent({
    name: "SnapshotProbe",
    setup() {
      api = useDocent();
      return () =>
        h("div", [
          h("button", { type: "button", "data-help": "alpha" }, "Alpha"),
          h(DocentButton, null, () => "Help"),
          h(DocentPanel),
          h(DocentOverlay),
        ]);
    },
  });
  const screen = await render(Probe, {
    global: {
      plugins: [
        createDocent({
          content,
          prefetch: "none",
          adapter: {
            onEvent: (name, props) => {
              events.push({ name, props });
            },
          },
        }),
      ],
    },
  });
  if (!api) throw new Error("missing docent api");
  expect(api.getScreenSnapshot()).toBeNull();
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() =>
      api
        ?.getScreenSnapshot()
        ?.rows.some((row) => row.kind === "topic" && row.id === "alpha"),
    )
    .toBe(true);
  const snapshot = api.getScreenSnapshot();
  if (!snapshot) throw new Error("missing snapshot");
  const context = getScreenContext({
    snapshot,
    lookup: (id) => content.get(id),
  });
  expect(context.controls.map((item) => item.title)).toContain("Alpha title");
  expect(highlightById(api, "alpha")).toBe(true);
  expect(events).toEqual([
    { name: "select-topic", props: { id: "alpha", count: 1 } },
  ]);
});
