<script lang="ts">
import type { Snippet } from "svelte";

let { class: className, children }: { class?: string; children?: Snippet } =
  $props();
</script>

<docent-button class={className}>{@render children?.()}</docent-button>
