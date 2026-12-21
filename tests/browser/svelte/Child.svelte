<script lang="ts">
import { getDocent } from "../../../packages/svelte/src/index.ts";
import { captureChild } from "./capture.ts";

const api = getDocent();
captureChild(api.state);
</script>

<span data-testid="child-open">{api.state.open}</span>
