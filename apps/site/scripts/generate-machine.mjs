import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createSearchAPI } from "fumadocs-core/search/server";
import { frontmatterValue, mdxToMarkdown } from "./lib/markdown.mjs";

const ORIGIN = "https://docent.drawer.sh";

export async function generateMachine(root) {
  const content = join(root, "apps/site/content/docs");
  const pages = [];
  walk(content, "/docs", true, pages);
  if (pages.length === 0) throw new Error("no docs pages");

  const publicDir = join(root, "apps/site/public");
  mkdirSync(publicDir, { recursive: true });
  rmSync(join(publicDir, "docs"), { recursive: true, force: true });
  for (const page of pages) {
    const relative =
      page.href === "/docs" ? "docs.md" : `${page.href.slice(1)}.md`;
    const file = join(publicDir, relative);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, page.markdown);
  }

  writeFileSync(join(publicDir, "llms.txt"), llmsTxt(pages));
  writeFileSync(
    join(publicDir, "llms-full.txt"),
    `${pages.map((page) => page.markdown.trim()).join("\n\n")}\n`,
  );

  const indexes = [
    {
      title: "Home",
      description: "The docent landing page.",
      url: "/",
      content: "docent landing page tag controls help",
    },
    {
      title: "UI/UX audit",
      description: "An annotated canvas of docent’s help components.",
      url: "/audit",
      content: "design rationale help button numbered badges panel",
    },
    {
      title: "Playground",
      description: "Scenarios that exercise help mode.",
      url: "/play",
      content: "Playground scenarios dialogs toolbar table scrollers drawer",
    },
    ...pages.map((page) => ({
      title: page.title,
      description: page.description,
      url: page.href,
      content: plain(page.markdown),
    })),
  ];
  const api = createSearchAPI("simple", { indexes });
  const exported = await api.export();
  if (!exported || typeof exported !== "object" || exported.type !== "simple") {
    throw new Error("search export is not a simple index");
  }
  writeFileSync(join(publicDir, "search.json"), JSON.stringify(exported));

  const catalog = pages.map((page) => ({
    title: page.title,
    href: page.href,
    description: page.description,
  }));
  writeFileSync(
    join(root, "apps/site/lib/docs-pages.generated.ts"),
    `export const docsPages = ${JSON.stringify(catalog, null, 2)} as const;\n`,
  );
  writeFileSync(
    join(root, "e2e/site/docs-routes.json"),
    `${JSON.stringify(
      pages.map((page) => ({
        href: page.href,
        title: page.title,
        sectionSample: page.sectionSample,
      })),
      null,
      2,
    )}\n`,
  );
  return { pages };
}

function walk(dir, urlPrefix, sectionSampleForAll, pages) {
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  if (!Array.isArray(meta.pages)) {
    throw new Error(`${dir} meta.json has no pages array`);
  }
  let firstInFolder = true;
  for (const entry of meta.pages) {
    if (typeof entry !== "string") {
      throw new Error(`${dir} has a non-string page entry`);
    }
    if (entry.startsWith("---")) continue;
    const child = join(dir, entry);
    if (existsMeta(child)) {
      walk(child, `${urlPrefix}/${entry}`, false, pages);
      continue;
    }
    const file = join(dir, `${entry}.mdx`);
    const href =
      entry === "index" && urlPrefix === "/docs"
        ? "/docs"
        : `${urlPrefix}/${entry}`;
    pages.push(readPage(file, href, sectionSampleForAll || firstInFolder));
    firstInFolder = false;
  }
}

function existsMeta(dir) {
  try {
    readFileSync(join(dir, "meta.json"), "utf8");
    return true;
  } catch {
    return false;
  }
}

function readPage(file, href, sectionSample) {
  let source;
  try {
    source = readFileSync(file, "utf8");
  } catch {
    throw new Error(`missing docs page ${file}`);
  }
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
  if (!match?.[1]) throw new Error(`${file} has no frontmatter`);
  const title = frontmatterValue(match[1], "title");
  const description = frontmatterValue(match[1], "description");
  if (title.length === 0 || description.length === 0) {
    throw new Error(`${file} needs a title and a description`);
  }
  const markdown = mdxToMarkdown(source);
  const words = wordCount(markdown);
  if (!href.startsWith("/docs/api/") && words > 1500) {
    throw new Error(`${href} is ${words} words`);
  }
  return {
    href,
    title,
    description,
    markdown,
    words,
    sectionSample,
    file,
  };
}

function wordCount(markdown) {
  const prose = markdown.replace(/```[\s\S]*?```/g, " ");
  return prose.split(/\s+/).filter((word) => word.length > 0).length;
}

function plain(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function llmsTxt(pages) {
  const lines = [
    "# docent",
    "",
    "> docent tags the controls in your app and shows a live, numbered map of the current screen, with the help text next to each control. These links are the Markdown copy of the docs.",
    "",
    "docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.",
    "",
  ];
  let section = "";
  for (const page of pages) {
    const next = sectionOf(page.href);
    if (next !== section) {
      section = next;
      lines.push(`## ${section}`, "");
    }
    const mdHref = page.href === "/docs" ? "/docs.md" : `${page.href}.md`;
    lines.push(`- [${page.title}](${ORIGIN}${mdHref}): ${page.description}`);
  }
  lines.push("");
  return lines.join("\n");
}

function sectionOf(href) {
  const parts = href.split("/").filter((part) => part.length > 0);
  if (parts.length < 3) return "Docs";
  const names = {
    quickstart: "Quickstart",
    concepts: "Concepts",
    dialogs: "Dialogs",
    ui: "UI",
    api: "API reference",
    migration: "Migration",
  };
  return names[parts[1]] ?? parts[1];
}
