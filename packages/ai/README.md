![@drawerhq/docent-ai, the docent AI package](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/ai.png)

# @drawerhq/docent-ai

Screen summary built only from docent registry text, for a host assistant.

```bash
npm install @drawerhq/docent-ai
```

docent does not choose a model and does not send the prompt. Wire this inside the assistant you already run.

```ts
import {
  getScreenContext,
  highlightById,
  toPromptText,
} from "@drawerhq/docent-ai";
import {
  defineHelp,
  type HelpStore,
  type WatchSnapshot,
} from "@drawerhq/docent-core";

const registry = defineHelp({
  "slips.add": { title: "Add slip", summary: "Add a slip to the inbox." },
});

export function promptFor(snapshot: WatchSnapshot): string {
  const context = getScreenContext({
    snapshot,
    lookup: (id) => registry.get(id),
    pathname: location.pathname,
  });
  return toPromptText(context);
}

export function show(store: HelpStore, id: string): boolean {
  return highlightById({ store }, id);
}
```

When the help object has `selectTopic`, `highlightById` calls that instead, so `select-topic` fires. `{ store }` still sets the highlight directly.

## Size

Brotli budget for the screen-context entry, not counting `@drawerhq/docent-core`: 2 kB.

## Docs

- [AI](https://docent.drawer.sh/docs/ai)
- [API reference](https://docent.drawer.sh/docs/api/ai)

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
