<script lang="ts">
import DialogFields from "./DialogFields.svelte";

let clicks = $state(0);
let dialog: HTMLDialogElement | undefined = $state();
</script>

<p data-testid="page-counter">{clicks}</p>
<button type="button" data-help="page.behind" onclick={() => (clicks += 1)}>
  Page control
</button>
<button type="button" data-testid="open-modal" onclick={() => dialog?.showModal()}>
  Open
</button>
<dialog
  bind:this={dialog}
  id="native-transform-dlg"
  class="native-dialog"
  aria-label="Transformed dialog"
>
  <DialogFields />
  <button type="button" onclick={() => dialog?.close()}>Close</button>
</dialog>
