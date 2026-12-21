import type { Metadata } from "next";
import type { ReactElement } from "react";
import { source } from "@/lib/source";
import { useMDXComponents } from "@/mdx-components";
import { Canvas } from "./canvas";
import "./audit.css";

export const metadata: Metadata = {
  title: "UI/UX audit of docent",
  description:
    "Explore six design decisions behind the Help button, numbered badges and topic panel in a live packing list.",
};

export default async function AuditPage(): Promise<ReactElement> {
  const page = source.getPage(["ui", "design"]);
  if (!page) throw new Error("Missing UI/UX article at /docs/ui/design");
  const { toc } = await page.data.load();
  const Article = page.data.body;
  const components = useMDXComponents({ h2: "h3" });
  return (
    <>
      <Canvas />
      <article
        className="audit-analysis"
        id="analysis"
        aria-labelledby="analysis-title"
      >
        <div className="prose">
          <h2 id="analysis-title">{page.data.title}</h2>
          <p className="audit-intro">{page.data.description}</p>
          <Article components={components} />
          <a href="#site-main">Back to the canvas ↑</a>
        </div>
        <nav aria-label="Article sections">
          <strong>In this article</strong>
          {toc.map(({ url, title }) => (
            <a href={url} key={url}>
              {title}
            </a>
          ))}
        </nav>
      </article>
    </>
  );
}
