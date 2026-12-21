/** PNG path for a docs page. The index is `/og/docs.png` so it does not collide with `/og/docs/...`. */
export function docsOgPath(slug: string[] | undefined): string {
  return `/og/${docsOgSlug(slug).join("/")}`;
}

export function docsOgSlug(slug: string[] | undefined): string[] {
  const parts = ["docs", ...(slug ?? [])];
  const last = parts[parts.length - 1] ?? "docs";
  return [...parts.slice(0, -1), `${last}.png`];
}
