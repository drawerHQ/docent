import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from "fumadocs-ui/layouts/docs/page";
import {
  TOCPopover,
  TOCProvider,
} from "fumadocs-ui/layouts/docs/page/slots/toc";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { CopyPage } from "@/components/docs/copy-page";
import { SiteTOC } from "@/components/docs/toc";
import { docsOgPath } from "@/lib/og-path";
import { source } from "@/lib/source";
import { useMDXComponents } from "@/mdx-components";
import { mdxToMarkdown } from "../../../scripts/lib/markdown.mjs";

export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<ReactElement> {
  const { slug } = await params;
  const page = source.getPage(slug);
  if (!page) {
    notFound();
  }

  const content = await page.data.load();
  const MDX = page.data.body;
  const copyPage = <CopyPage markdown={markdownFor(slug)} />;

  return (
    <DocsPage
      toc={content.toc}
      // On wide screens the copy action sits under "On this page", so every
      // page has the same right-hand column, headings or not. Narrower
      // screens get it at the end of the page instead: a footer would show
      // the TOC popover on pages with no headings, and its inline styles
      // push long pages past the hashed CSP's header-line limit. "block"
      // sets one inline padding per heading depth, where the outline styles
      // add an inline width per item.
      tableOfContent={{ style: "block", footer: copyPage }}
      tableOfContentPopover={{ style: "block" }}
      slots={{
        toc: { provider: TOCProvider, main: SiteTOC, popover: TOCPopover },
      }}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <MDX components={useMDXComponents()} />
      </DocsBody>
      <div className="xl:hidden">{copyPage}</div>
    </DocsPage>
  );
}

export function generateStaticParams(): { slug?: string[] }[] {
  return source.generateParams();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = source.getPage(slug);
  if (!page) return {};
  const image = docsOgPath(slug);
  return {
    title: page.data.title,
    description: page.data.description,
    openGraph: { images: [image] },
  };
}

function markdownFor(slug: string[] | undefined): string {
  const parts = slug && slug.length > 0 ? slug : ["index"];
  const name = parts[parts.length - 1];
  if (!name) throw new Error("docs slug is empty");
  const file = join(
    process.cwd(),
    "content",
    "docs",
    ...parts.slice(0, -1),
    `${name}.mdx`,
  );
  return mdxToMarkdown(readFileSync(file, "utf8"));
}
