<script setup lang="ts">
import {
  DocentButton,
  DocentOverlay,
  DocentPanel,
} from "@drawerhq/docent-vue";
import { ref } from "vue";
import { RouterView, useRoute, useRouter } from "vue-router";
import { addSlip, notes } from "./notes";

const route = useRoute();
const router = useRouter();
const settings = ref<HTMLDialogElement | null>(null);

function onNav(event: MouseEvent, href: string): void {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  ) {
    return;
  }
  event.preventDefault();
  void router.push(href);
}

function onDensity(event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) return;
  const value = target.value;
  if (value === "comfortable" || value === "compact") {
    notes.density = value;
  }
}

function onConfirm(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement) notes.confirm = target.checked;
}

function onQuery(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement) notes.query = target.value;
}
</script>

<template>
  <div class="slips-main">
    <header>
      <h1>Slips</h1>
      <nav aria-label="Strips">
        <a
          href="/"
          :aria-current="route.path === '/' ? 'page' : undefined"
          @click="onNav($event, '/')"
        >
          Inbox
        </a>
        <a
          href="/archive"
          :aria-current="route.path === '/archive' ? 'page' : undefined"
          @click="onNav($event, '/archive')"
        >
          Archive
        </a>
      </nav>
      <DocentButton>Help</DocentButton>
      <button type="button" data-help="slips.new" @click="addSlip(route.path)">
        New note
      </button>
      <button
        type="button"
        data-help="slips.settings"
        @click="settings?.showModal()"
      >
        Settings
      </button>
    </header>
    <main>
      <label>
        Search slips
        <input
          type="search"
          data-help="slips.search"
          :value="notes.query"
          @input="onQuery"
        />
      </label>
      <RouterView />
    </main>
    <dialog ref="settings" aria-labelledby="slips-settings-title">
      <h2 id="slips-settings-title">Settings</h2>
      <label>
        Density
        <select
          data-help="slips.density"
          :value="notes.density"
          @change="onDensity"
        >
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          data-help="slips.confirm"
          :checked="notes.confirm"
          @change="onConfirm"
        />
        Ask before discarding
      </label>
      <p v-if="notes.confirm">Discarding a slip will ask first.</p>
      <button type="button" @click="settings?.close()">Done</button>
    </dialog>
  </div>
  <DocentPanel />
  <DocentOverlay />
</template>
