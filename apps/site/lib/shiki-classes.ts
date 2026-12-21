/**
 * Shiki writes token colours as inline style attributes. The site's style
 * policy drops those, so this moves each colour into a class that
 * app/shiki.css defines (scripts/shiki-css.mjs writes that file).
 */

interface HastNode {
  type: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const COLOR = /^--shiki-(light|dark):\s*#([0-9a-f]{3,8})$/i;
const ITALIC = /^--shiki-(light|dark)-font-style:\s*italic$/i;

function shikiClass(scheme: "light" | "dark", hex: string): string {
  return `s${scheme === "light" ? "l" : "d"}-${hex.toLowerCase()}`;
}

function split(style: string): { classes: string[]; rest: string[] } {
  const classes: string[] = [];
  const rest: string[] = [];
  for (const part of style.split(";")) {
    const decl = part.trim();
    if (!decl) continue;
    const color = COLOR.exec(decl);
    if (color?.[1] && color[2]) {
      classes.push(
        shikiClass(color[1] === "light" ? "light" : "dark", color[2]),
      );
      continue;
    }
    if (ITALIC.test(decl)) {
      if (!classes.includes("s-italic")) classes.push("s-italic");
      continue;
    }
    if (decl.startsWith("--shiki-")) continue;
    rest.push(decl);
  }
  return { classes, rest };
}

function words(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") return value.split(/\s+/).filter(Boolean);
  return [];
}

function convert(node: HastNode): void {
  const props = node.properties;
  const style = props?.style;
  if (props && typeof style === "string" && style.includes("--shiki-")) {
    const { classes, rest } = split(style);
    props.className = [
      ...words(props.class),
      ...words(props.className),
      ...classes,
    ];
    delete props.class;
    if (rest.length > 0) props.style = rest.join(";");
    else delete props.style;
  }
  for (const child of node.children ?? []) convert(child);
}

/** Shiki transformer for MDX code blocks and server-highlighted snippets. */
export const shikiClassTransformer = {
  name: "docent-site:style-to-class",
  pre(this: { options: { lang?: string } }, node: HastNode): void {
    if (node.properties && this.options.lang)
      node.properties["data-language"] = this.options.lang;
  },
  root(root: HastNode): void {
    convert(root);
  },
};
