import { defineHelp, type HelpRegistry } from "@drawerhq/docent-core";

export const describeSample: HelpRegistry = defineHelp({
  "demo.add": {
    title: "Add item",
    summary: "Append a line to the kit list.",
  },
});
