<script setup lang="ts">
import {
  DocentButton,
  DocentOverlay,
  DocentPanel,
} from "@drawerhq/docent-vue";
import { RouterView } from "vue-router";
</script>

<template>
  <RouterView />
  <DocentButton>Help</DocentButton>
  <DocentPanel class="docent-fixture-panel" />
  <DocentOverlay />
</template>
