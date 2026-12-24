![@drawerhq/docent-svelte, the docent Svelte package](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/svelte.png)

# @drawerhq/docent-svelte

Svelte components that show docent help for the current screen.

```bash
npm install @drawerhq/docent-core @drawerhq/docent-svelte @drawerhq/docent-theme
npm install -D @drawerhq/docent-cli
npx docent init
```

Import `@drawerhq/docent-theme/theme.css` from the root layout.

```svelte
<script lang="ts">
  import { defineHelp } from "@drawerhq/docent-core";
  import { DocentButton, DocentOverlay, DocentPanel, setDocent } from "@drawerhq/docent-svelte";

  const help = defineHelp({
    "slips.add": { title: "Add slip", summary: "Add a slip to the inbox." },
    "slips.archive": { title: "Archive", summary: "Open the archive." },
  });

  setDocent({ content: help, adapter: { pathname: "/" } });
</script>

<button type="button" data-help="slips.add">Add</button>
<a href="/archive" data-help="slips.archive">Archive</a>
<DocentButton>Help</DocentButton>
<DocentPanel />
<DocentOverlay />
```

## Size

Brotli budgets. Svelte is not counted. The always-loaded tier includes `@drawerhq/docent-dom`.

| Tier              | Budget |
| ----------------- | ------ |
| Always loaded     | 3.5 kB |
| Adapter only      | 0.6 kB |
| SvelteKit adapter | 0.3 kB |

## Docs

- [Svelte quickstart](https://docent.drawer.sh/docs/quickstart/svelte)
- [API reference](https://docent.drawer.sh/docs/api/svelte)

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
