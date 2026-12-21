<script lang="ts">
import DialogFields from "./DialogFields.svelte";

let clicks = $state(0);
let open = $state(false);
</script>

<p data-testid="page-counter">{clicks}</p>
<button type="button" data-help="page.behind" onclick={() => (clicks += 1)}>
  Page control
</button>
<button type="button" data-testid="open-modal" onclick={() => (open = true)}>Open</button>
{#if open}
  <div role="dialog" aria-modal="true" aria-label="Dialog">
    <DialogFields />
    <button type="button" onclick={() => (open = false)}>Close</button>
  </div>
{/if}
