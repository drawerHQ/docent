/**
 * Ids already present in an `aria-describedby` value, in order.
 * @internal Not covered by semver.
 */
export function describedByTokens(value: string | null): string[] {
  if (!value) return [];
  return value.split(/\s+/).filter((token) => token.length > 0);
}

/**
 * Append `id` when it is missing. Existing tokens stay in place.
 * The result is the next attribute value, never a saved snapshot.
 * @internal Not covered by semver.
 */
export function addDescribedByToken(value: string | null, id: string): string {
  const tokens = describedByTokens(value);
  if (tokens.includes(id)) return tokens.join(" ");
  tokens.push(id);
  return tokens.join(" ");
}

/**
 * Drop only `id`. Other tokens the app wrote are left alone.
 * `null` means the attribute should be removed.
 * @internal Not covered by semver.
 */
export function removeDescribedByToken(
  value: string | null,
  id: string,
): string | null {
  const tokens = describedByTokens(value).filter((token) => token !== id);
  if (tokens.length === 0) return null;
  return tokens.join(" ");
}

/**
 * Add `id` to the element's token list. No-op when it is already there.
 * @internal Not covered by semver.
 */
export function addDescribedBy(element: Element, id: string): void {
  const next = addDescribedByToken(
    element.getAttribute("aria-describedby"),
    id,
  );
  if (element.getAttribute("aria-describedby") === next) return;
  element.setAttribute("aria-describedby", next);
}

/**
 * Remove only `id` from the element's token list.
 * @internal Not covered by semver.
 */
export function removeDescribedBy(element: Element, id: string): void {
  const next = removeDescribedByToken(
    element.getAttribute("aria-describedby"),
    id,
  );
  if (next === null) element.removeAttribute("aria-describedby");
  else element.setAttribute("aria-describedby", next);
}
