![Slips, the docent example app in SvelteKit](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/example-svelte.png)

# Slips (SvelteKit)

A small notes strip: pin a slip, search the strip, and open settings. The Help button opens a docent panel of the controls on this page. Inbox (`/`) and Archive (`/archive`) each have their own guide.

```bash
pnpm install
pnpm dev
```

Inside this monorepo, install from the repo root, then run `pnpm --filter example-svelte dev`.

Docent is wired in `src/routes/+layout.svelte`. `setDocent` takes `src/help/registry.ts` and `src/help/articles.ts`, and `sveltekitAdapter` follows `page` and `goto`. The DOM host re-reads that pathname on `popstate`, so `afterNavigate` dispatches one (without `history.state`, which SvelteKit would treat as a real traversal). `DocentButton`, `DocentPanel`, and `DocentOverlay` render after `onMount` so hydration does not upgrade them early. `@drawerhq/docent-theme/theme.css` is imported once from the layout. Controls are tagged with `data-help`.

`pnpm build` prerenders both routes into `out/`. `pnpm preview` serves that folder. `pnpm check` compares the tags with the registry.

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
