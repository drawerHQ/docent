<script lang="ts">
let input: HTMLInputElement | undefined = $state();

$effect(() => {
  const el = input;
  if (!el) return;
  el.focus();
  el.setSelectionRange(0, el.value.length);
});
</script>

<label for="modal-input">Note</label>
<input
  bind:this={input}
  id="modal-input"
  class="modal-input"
  data-testid="modal-input"
  value="selected text"
/>
<button type="button" data-help="modal.primary">Primary</button>
<button type="button" data-help="modal.secondary">Secondary</button>
