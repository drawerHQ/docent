![@drawerhq/docent-vue, the docent Vue package](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/vue.png)

# @drawerhq/docent-vue

Vue plugin and components that show docent help for the current screen.

```bash
npm install @drawerhq/docent-core @drawerhq/docent-vue @drawerhq/docent-theme
npm install -D @drawerhq/docent-cli
npx docent init
```

Import `@drawerhq/docent-theme/theme.css` from the app entry.

```vue
<script lang="ts">
import { defineHelp } from "@drawerhq/docent-core";
import { DocentButton, createDocent } from "@drawerhq/docent-vue";
import { defineComponent, h } from "vue";

const help = defineHelp({
  "slips.add": { title: "Add slip", summary: "Add a slip to the inbox." },
  "slips.archive": { title: "Archive", summary: "Open the archive." },
});

export const docent = createDocent({
  content: help,
  adapter: { pathname: "/" },
});

export default defineComponent({
  name: "SlipActions",
  setup() {
    return () =>
      h("div", [
        h("button", { type: "button", "data-help": "slips.add" }, "Add"),
        h("a", { href: "/archive", "data-help": "slips.archive" }, "Archive"),
        h(DocentButton, null, () => "Help"),
      ]);
  },
});
</script>
```

## Size

Brotli budgets. Vue is not counted. The always-loaded tier includes `@drawerhq/docent-dom`.

| Tier               | Budget |
| ------------------ | ------ |
| Always loaded      | 3.5 kB |
| Adapter only       | 0.6 kB |
| Vue Router adapter | 0.3 kB |

## Docs

- [Vue quickstart](https://docent.drawer.sh/docs/quickstart/vue)
- [API reference](https://docent.drawer.sh/docs/api/vue)

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
