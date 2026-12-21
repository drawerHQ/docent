<script lang="ts">
import type { Snippet } from "svelte";

let {
  class: className,
  article,
  topic,
  children,
}: {
  class?: string;
  article?: string;
  topic?: string;
  children?: Snippet;
} = $props();
</script>

<docent-link class={className} {article} {topic}>{@render children?.()}</docent-link>
