<script setup lang="ts">
import { ref } from "vue";
import DialogFields from "./DialogFields.vue";

const clicks = ref(0);
const open = ref(false);
</script>

<template>
  <p data-testid="page-counter">{{ clicks }}</p>
  <button type="button" data-help="page.behind" @click="clicks += 1">Page control</button>
  <button type="button" data-testid="open-modal" @click="open = true">Open</button>
  <div v-if="open" role="dialog" aria-modal="true" aria-label="Dialog">
    <DialogFields />
    <button type="button" @click="open = false">Close</button>
  </div>
</template>
