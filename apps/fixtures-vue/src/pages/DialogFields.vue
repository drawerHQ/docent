<script setup lang="ts">
import { onMounted, ref } from "vue";

const input = ref<HTMLInputElement | null>(null);

onMounted(() => {
  const el = input.value;
  if (!el) return;
  el.focus();
  el.setSelectionRange(0, el.value.length);
});
</script>

<template>
  <label for="modal-input">Note</label>
  <input
    id="modal-input"
    ref="input"
    class="modal-input"
    data-testid="modal-input"
    value="selected text"
  />
  <button type="button" data-help="modal.primary">Primary</button>
  <button type="button" data-help="modal.secondary">Secondary</button>
</template>
