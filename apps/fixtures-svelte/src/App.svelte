<script lang="ts">
import {
  DocentButton,
  DocentOverlay,
  DocentPanel,
  setDocent,
} from "@drawerhq/docent-svelte";
import { sveltekitAdapter } from "@drawerhq/docent-svelte/kit";
import { articles, content, initialState } from "./fixture-help";
import AriaDialog from "./pages/AriaDialog.svelte";
import NativeDialog from "./pages/NativeDialog.svelte";
import PageRoute from "./pages/PageRoute.svelte";
import { mountProbeFromSearch } from "./probe";
import { goto, page } from "./router.svelte.ts";
import "@drawerhq/docent-theme/theme.css";
import "./fixture.css";

setDocent({
  content,
  articles,
  adapter: sveltekitAdapter({ page, goto }),
  initial: initialState(),
});
mountProbeFromSearch(window.location.search);
</script>

{#if page.url.pathname === "/dom-matrix"}
  <PageRoute />
{:else if page.url.pathname === "/modal/native-transform"}
  <NativeDialog />
{:else if page.url.pathname === "/modal/radix-latest"}
  <AriaDialog />
{/if}
<DocentButton>Help</DocentButton>
<DocentPanel class="docent-fixture-panel" />
<DocentOverlay />
