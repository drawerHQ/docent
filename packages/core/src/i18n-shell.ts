/**
 * Labels the always-loaded button and link can show before help mode loads.
 * The rest of the catalogue stays in `defaultMessages`.
 */
export function createShellMessages(overrides?: {
  readonly "panel.title"?: string;
  readonly "helpLink.default"?: string;
}): (
  key: string,
  params?: Readonly<Record<string, string | number>>,
) => string {
  const title = overrides?.["panel.title"] ?? "Help";
  const link = overrides?.["helpLink.default"] ?? "Help";
  return (key) => {
    if (key === "panel.title") return title;
    if (key === "helpLink.default") return link;
    return key;
  };
}
