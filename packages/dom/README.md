![@drawerhq/docent-dom, the docent Vanilla package](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/dom.png)

# @drawerhq/docent-dom

Framework-free custom elements that show docent help for the current screen.

```bash
npm install @drawerhq/docent-core @drawerhq/docent-dom @drawerhq/docent-theme
npm install -D @drawerhq/docent-cli
npx docent init
```

```ts
import { defineHelp } from "@drawerhq/docent-core";
import { createHelp, defineElements } from "@drawerhq/docent-dom";
import "@drawerhq/docent-theme/theme.css";

const help = defineHelp({
  "slips.add": { title: "Add slip", summary: "Add a slip to the inbox." },
  "slips.archive": { title: "Archive", summary: "Open the archive." },
});

// pushState fires no popstate, so tell docent about in-app navigation.
const routeListeners = new Set<() => void>();

export function go(href: string): void {
  const next = new URL(href, location.href);
  history.pushState(null, "", next.pathname);
  for (const listener of routeListeners) listener();
}

const api = createHelp({
  content: help,
  adapter: {
    navigate: go,
    subscribe(onRouteChange) {
      routeListeners.add(onRouteChange);
      return () => routeListeners.delete(onRouteChange);
    },
  },
});

defineElements(api);
```

## Size

Brotli budgets:

| Tier          | Budget  |
| ------------- | ------- |
| Always loaded | 3 kB    |
| Help mode     | 25.5 kB |

## Docs

- [Vanilla quickstart](https://docent.drawer.sh/docs/quickstart/vanilla)
- [API reference](https://docent.drawer.sh/docs/api/dom)

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
