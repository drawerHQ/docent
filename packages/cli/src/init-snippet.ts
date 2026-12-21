// Separate from the command entry so these strings stay out of dist/bin.js.

type Framework = "next" | "react" | "vue" | "sveltekit" | "svelte" | "vanilla";

const registryImports = `import articles from "./help/articles.js";
import registry from "./help/registry.js";`;
const contentFields = "content: registry, articles";

export function nextSteps(): string {
  return [
    "Next: replace the app.home and app.help seed in src/help/registry.ts, tag your controls, then run docent check.",
    "An untagged app.help is a potentially stale definition warning. Warnings fail only with --strict.",
  ].join("\n");
}

export function snippet(
  framework: Framework,
  deps: Record<string, unknown>,
): string {
  if (framework === "next" || framework === "react") {
    return `import { HelpProvider } from "@drawerhq/docent-react";
${registryImports}
export function App() {
  return <HelpProvider content={registry} articles={articles} />;
}`;
  }
  if (framework === "vue") {
    const router = "vue-router" in deps;
    const extra = router
      ? `\nimport { vueRouterAdapter } from "@drawerhq/docent-vue/router";`
      : "";
    const adapter = router ? ", adapter: vueRouterAdapter(router)" : "";
    return `import { createDocent } from "@drawerhq/docent-vue";${extra}
${registryImports}
app.use(createDocent({ ${contentFields}${adapter} }));`;
  }
  if (framework === "svelte" || framework === "sveltekit") {
    const kit = framework === "sveltekit";
    const extra = kit
      ? `\n  import { sveltekitAdapter } from "@drawerhq/docent-svelte/kit";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";`
      : "";
    const adapter = kit ? ", adapter: sveltekitAdapter({ page, goto })" : "";
    return `<script lang="ts">
  import { setDocent } from "@drawerhq/docent-svelte";${extra}
  ${registryImports.split("\n").join("\n  ")}
  setDocent({ ${contentFields}${adapter} });
</script>`;
  }
  return `import { createHelp, defineElements } from "@drawerhq/docent-dom";
${registryImports}
const help = createHelp({ ${contentFields} });
defineElements(help);
<docent-button></docent-button>
<docent-panel></docent-panel>
<docent-overlay></docent-overlay>`;
}
