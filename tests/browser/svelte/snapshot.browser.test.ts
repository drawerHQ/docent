import { defineHelp } from "@drawerhq/docent-core";
import { expect, test } from "vitest";
import { render } from "vitest-browser-svelte";
import {
  getScreenContext,
  highlightById,
} from "../../../packages/ai/src/index.ts";
import Snapshot from "./Snapshot.svelte";
import { snapshotApi, snapshotEvents } from "./snapshot-capture.ts";

const content = defineHelp({
  alpha: { title: "Alpha title", summary: "A control" },
});

test("getDocent().getScreenSnapshot is null until help opens, then highlightById selects the topic", async () => {
  const screen = await render(Snapshot);
  if (!snapshotApi) throw new Error("missing docent api");
  expect(snapshotApi.getScreenSnapshot()).toBeNull();
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() =>
      snapshotApi
        ?.getScreenSnapshot()
        ?.rows.some((row) => row.kind === "topic" && row.id === "alpha"),
    )
    .toBe(true);
  const snapshot = snapshotApi.getScreenSnapshot();
  if (!snapshot) throw new Error("missing snapshot");
  const context = getScreenContext({
    snapshot,
    lookup: (id) => content.get(id),
  });
  expect(context.controls.map((item) => item.title)).toContain("Alpha title");
  expect(highlightById(snapshotApi, "alpha")).toBe(true);
  expect(snapshotEvents).toEqual([
    { name: "select-topic", props: { id: "alpha", count: 1 } },
  ]);
});
