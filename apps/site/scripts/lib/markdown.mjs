/**
 * Turns an MDX docs page into the Markdown copy served at `/docs/<slug>.md`.
 * Frontmatter `title` and `description` become the heading and the opening line.
 */
export function mdxToMarkdown(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match?.[1]) {
    const body = source.trim();
    return body.length === 0 ? "" : `${body}\n`;
  }
  const frontmatter = match[1];
  const body = source.slice(match[0].length).trim();
  const title = frontmatterValue(frontmatter, "title");
  const description = frontmatterValue(frontmatter, "description");
  const parts = [];
  if (title.length > 0) parts.push(`# ${title}`);
  if (description.length > 0) parts.push(description);
  if (body.length > 0) parts.push(body);
  return `${parts.join("\n\n")}\n`;
}

export function frontmatterValue(frontmatter, key) {
  const line = new RegExp(`^${key}:\\s*(.*)$`, "m").exec(frontmatter);
  if (!line?.[1]) return "";
  return unquote(line[1].trim());
}

function unquote(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}
