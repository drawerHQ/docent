![Slips, the docent example app in Vue](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/example-vue.png)

# Slips (Vue)

A small notes strip: pin a slip, search the strip, and open settings. The Help button opens a docent panel of the controls on this page. Inbox (`/`) and Archive (`/archive`) each have their own guide.

```bash
pnpm install
pnpm dev
```

Inside this monorepo, install from the repo root, then run `pnpm --filter example-vue dev`.

Docent is wired in `src/main.ts`. `createDocent` takes `src/help/registry.ts` and `src/help/articles.ts`, and `vueRouterAdapter` follows Vue Router. The DOM host re-reads that pathname on `popstate`, so `router.afterEach` dispatches one when the path changes. `DocentButton`, `DocentPanel`, and `DocentOverlay` live in `src/App.vue`. `@drawerhq/docent-theme/theme.css` is imported once from `src/main.ts`. Controls are tagged with `data-help`.

`pnpm check` compares those tags with the registry. `pnpm build` and `pnpm preview` serve the production build.

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
