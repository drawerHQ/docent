import { defineHelp } from "@drawerhq/docent-core";

const registry = defineHelp({
  slips: {
    title: "Slips",
    summary: "The strip of short notes.",
    level: "screen",
  },
  "slips.new": {
    title: "New note",
    summary: "Start a blank slip.",
    parent: "slips",
  },
  "slips.pin": {
    title: "Pin",
    summary: "Pin this slip to the top of the strip.",
    description: "Pinned slips stay above the others.",
    parent: "slips",
  },
  "slips.search": {
    title: "Search",
    summary: "Find a slip by its first line.",
    description: "Matches the words written on each slip.",
    parent: "slips",
  },
  "slips.settings": {
    title: "Settings",
    summary: "Open slip settings.",
    parent: "slips",
  },
  "slips.density": {
    title: "Density",
    summary: "How tightly slips stack.",
    description: "Comfortable leaves more air between slips.",
    parent: "slips",
  },
  "slips.confirm": {
    title: "Confirm discard",
    summary: "Ask before a slip is discarded.",
    description: "Turn this on to confirm before a slip leaves the strip.",
    parent: "slips",
  },
});

export default registry;
