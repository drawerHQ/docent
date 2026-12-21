<script lang="ts">
let {
  class: className,
  mode,
}: { class?: string; mode?: "docked" | "floating" | "sheet" } = $props();
</script>

<docent-panel class={className} {mode}></docent-panel>
