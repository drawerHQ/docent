# Contributing

## Setup

Node.js 22 or newer. This repository pins Node.js 26 in `.node-version`. pnpm 12.29.0 is set in `packageManager` and installed through Corepack.

`@drawerhq/docent-svelte` is type-checked with TypeScript 6, because `svelte-check` needs that API. Every other package uses TypeScript 7.

```bash
pnpm install
pnpm exec playwright install
```

## Commands

```bash
pnpm lint
pnpm turbo run lint typecheck build test
pnpm check:packages
pnpm --filter site check:samples
pnpm --filter site check:links
```

End-to-end suites serve a built app. Build first. Override the port variables when more than one suite is running:

```bash
DOCENT_FIXTURES_PORT=4173 \
DOCENT_FIXTURES_VUE_PORT=4273 \
DOCENT_FIXTURES_SVELTE_PORT=4373 \
pnpm e2e

DOCENT_SITE_PORT=4473 pnpm e2e:site

DOCENT_EXAMPLES_PORT_BASE=4500 pnpm e2e:examples
```

`pnpm e2e` is the fixture suite (React, Vue, and Svelte). `pnpm e2e:site` serves `apps/site/out` with the generated `_headers` policy. `pnpm e2e:examples` builds the examples and serves them from `DOCENT_EXAMPLES_PORT_BASE` upward. The defaults above match the Playwright configs.

WebKit on macOS follows Safari's setting “Tab moves between text fields only”. Keyboard tests on WebKit for Darwin press Alt+Tab instead of Tab.

## Performance budget

At 500 tags, a cold scan takes at most 16 ms and an incremental rescan's p95 at most 8 ms. No frame takes more than 50 ms. Check it on a quiet machine before each release, with nothing else running:

```bash
pnpm turbo run build --filter=fixtures
DOCENT_PERF_GATE=1 pnpm exec playwright test e2e/perf.spec.ts --project=chromium
```

CI runs the same test with `DOCENT_PERF_SCALE=2.5`. A shared runner is several times slower, so CI fails only on a large regression.

## Changesets

Run `pnpm changeset` for a user-facing change to a package, so the changelog entry exists at release. Skip it for docs, tests, and repository files that do not change package behaviour.

## Commits

Write an imperative sentence. Explain why in the body when the subject is not enough.

## Developer Certificate of Origin

Every commit must include a `Signed-off-by` line. `git commit -s` adds it.

That line certifies the [Developer Certificate of Origin](https://developercertificate.org/), version 1.1. By signing off, you confirm you can submit the change under the Apache-2.0 licence.
