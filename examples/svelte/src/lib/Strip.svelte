<script lang="ts">
import { notes, type View } from "./notes.svelte";

let { view }: { view: View } = $props();
const shown = $derived(notes.shown(view));
</script>

{#if shown.length === 0}
  <p>No slips on this strip match.</p>
{/if}
<ul class="slips-list" data-density={notes.density}>
  {#each shown as slip (slip.id)}
    <li>
      <p>{slip.text}</p>
      <button type="button" data-help="slips.pin" onclick={() => notes.pin(view, slip.id)}>
        Pin
      </button>
    </li>
  {/each}
</ul>
