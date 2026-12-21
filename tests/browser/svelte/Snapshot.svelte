<script lang="ts">
import { defineHelp } from "@drawerhq/docent-core";
import {
  DocentButton,
  DocentOverlay,
  DocentPanel,
  getDocent,
  setDocent,
} from "../../../packages/svelte/src/index.ts";
import { captureSnapshot } from "./snapshot-capture.ts";

const events: {
  name: string;
  props: Readonly<Record<string, string | number>>;
}[] = [];

setDocent({
  content: defineHelp({
    alpha: { title: "Alpha title", summary: "A control" },
  }),
  prefetch: "none",
  adapter: {
    onEvent: (name, props) => {
      events.push({ name, props });
    },
  },
});

const api = getDocent();
captureSnapshot(api, events);
</script>

<button type="button" data-help="alpha">Alpha</button>
<DocentButton>Help</DocentButton>
<DocentPanel />
<DocentOverlay />
