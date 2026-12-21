<script lang="ts">
import {
  DocentButton,
  DocentOverlay,
  DocentPanel,
  setDocent,
} from "@drawerhq/docent-svelte";
import { sveltekitAdapter } from "@drawerhq/docent-svelte/kit";
import { onMount, type Snippet } from "svelte";
import { afterNavigate, goto } from "$app/navigation";
import { page } from "$app/state";
import articles from "../help/articles";
import registry from "../help/registry";
import { type Density, notes } from "../lib/notes.svelte";
import "@drawerhq/docent-theme/theme.css";
import "../app.css";

let { children }: { children: Snippet } = $props();

setDocent({
  content: registry,
  articles,
  adapter: sveltekitAdapter({ page, goto, afterNavigate }),
});

let mounted = $state(false);
let settings = $state<HTMLDialogElement | undefined>();
const view = $derived(
  page.url.pathname === "/archive" ? "archive" : "inbox",
);

onMount(() => {
  mounted = true;
});

function onDensity(event: Event): void {
  const target = event.currentTarget;
  if (!(target instanceof HTMLSelectElement)) return;
  const value = target.value;
  if (value === "comfortable" || value === "compact") {
    notes.density = value satisfies Density;
  }
}

function onConfirm(event: Event): void {
  const target = event.currentTarget;
  if (target instanceof HTMLInputElement) notes.confirm = target.checked;
}
</script>

<div class="slips-main">
  <header>
    <h1>Slips</h1>
    <nav aria-label="Strips">
      <a href="/" aria-current={page.url.pathname === "/" ? "page" : undefined}>
        Inbox
      </a>
      <a
        href="/archive"
        aria-current={page.url.pathname === "/archive" ? "page" : undefined}
      >
        Archive
      </a>
    </nav>
    {#if mounted}
      <DocentButton>Help</DocentButton>
    {/if}
    <button type="button" data-help="slips.new" onclick={() => notes.add(view)}>
      New note
    </button>
    <button
      type="button"
      data-help="slips.settings"
      onclick={() => settings?.showModal()}
    >
      Settings
    </button>
  </header>
  <main>
    <label>
      Search slips
      <input type="search" data-help="slips.search" bind:value={notes.query} />
    </label>
    {@render children()}
  </main>
  <dialog bind:this={settings} aria-labelledby="slips-settings-title">
    <h2 id="slips-settings-title">Settings</h2>
    <label>
      Density
      <select data-help="slips.density" value={notes.density} onchange={onDensity}>
        <option value="comfortable">Comfortable</option>
        <option value="compact">Compact</option>
      </select>
    </label>
    <label>
      <input
        type="checkbox"
        data-help="slips.confirm"
        checked={notes.confirm}
        onchange={onConfirm}
      />
      Ask before discarding
    </label>
    {#if notes.confirm}
      <p>Discarding a slip will ask first.</p>
    {/if}
    <button type="button" onclick={() => settings?.close()}>Done</button>
  </dialog>
</div>
{#if mounted}
  <DocentPanel />
  <DocentOverlay />
{/if}
