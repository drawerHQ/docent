<script lang="ts">
import { defineHelp } from "@drawerhq/docent-core";
import { setDocent } from "../../../packages/svelte/src/index.ts";
import Host from "./Host.svelte";

let { show = true }: { show?: boolean } = $props();

setDocent({
  content: defineHelp({
    demo: { title: "Demo", summary: "A demo control" },
  }),
  articles: [],
});
</script>

<Host {show} />
