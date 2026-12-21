<script lang="ts">
import { getDocent } from "../../../packages/svelte/src/index.ts";
import Child from "./Child.svelte";

let { show = true }: { show?: boolean } = $props();
const api = getDocent();
</script>

{#if show}
  <Child />
{/if}
<button data-testid="toggle" type="button" onclick={() => api.toggle()}>toggle</button>
<span data-testid="parent-open">{api.state.open}</span>
