<script lang="ts">
import { defineHelp } from "@drawerhq/docent-core";
import { DocentButton, setDocent } from "../../../packages/svelte/src/index.ts";

setDocent({
  content: defineHelp({
    demo: { title: "Demo", summary: "A demo control" },
  }),
  articles: [],
});
</script>

<DocentButton>Help</DocentButton>
