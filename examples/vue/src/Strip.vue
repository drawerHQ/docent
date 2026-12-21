<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { notes, shownFor, togglePin } from "./notes";

const route = useRoute();
const shown = computed(() => shownFor(route.path));
</script>

<template>
  <p v-if="shown.length === 0">No slips on this strip match.</p>
  <ul class="slips-list" :data-density="notes.density">
    <li v-for="slip in shown" :key="slip.id">
      <p>{{ slip.text }}</p>
      <button
        type="button"
        data-help="slips.pin"
        @click="togglePin(route.path, slip.id)"
      >
        Pin
      </button>
    </li>
  </ul>
</template>
