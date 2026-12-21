<script setup lang="ts">
import { ref } from "vue";
import DialogFields from "./DialogFields.vue";

const clicks = ref(0);
const dialog = ref<HTMLDialogElement | null>(null);

function open(): void {
  dialog.value?.showModal();
}

function close(): void {
  dialog.value?.close();
}
</script>

<template>
  <p data-testid="page-counter">{{ clicks }}</p>
  <button type="button" data-help="page.behind" @click="clicks += 1">Page control</button>
  <button type="button" data-testid="open-modal" @click="open">Open</button>
  <dialog
    id="native-transform-dlg"
    ref="dialog"
    class="native-dialog"
    aria-label="Transformed dialog"
  >
    <DialogFields />
    <button type="button" @click="close">Close</button>
  </dialog>
</template>
