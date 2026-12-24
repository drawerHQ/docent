![Slips, the docent example app in Next.js](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/example-nextjs.png)

# Slips (Next.js)

A small notes strip: pin a slip, search the strip, and open settings. The Help button opens a docent panel of the controls on this page. Inbox (`/`) and Archive (`/archive`) each have their own guide.

```bash
pnpm install
pnpm dev
```

Inside this monorepo, install from the repo root, then run `pnpm --filter example-nextjs dev`.

Docent is wired in `src/app/providers.tsx`. That client component passes `src/help/registry.ts` and `src/help/articles.ts` to `HelpProvider`, and reads the pathname from Next's `usePathname` / `useRouter`. `HelpButton` sits in `src/app/slips.tsx`. `HelpPanel` and `HelpOverlay` stay mounted across the two routes. `@drawerhq/docent-theme/theme.css` is imported once from `src/app/layout.tsx`. Controls are tagged with `data-help`.

`pnpm build` writes a static export to `out/`. `pnpm preview` serves that folder. `pnpm check` compares the tags with the registry.

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
