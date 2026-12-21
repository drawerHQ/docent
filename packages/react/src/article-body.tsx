import {
  type Block,
  blocksFromHelp,
  type HelpArticle,
  type HelpBlock,
  type Inline,
} from "@drawerhq/docent-core";
import {
  type ComponentType,
  Fragment,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import { HelpContext } from "./context.js";

/**
 * Renderers for inline marks.
 * Renderers you supply are your responsibility to keep safe.
 */
export interface ArticleBodyComponents {
  Link?: ComponentType<{
    href: string;
    children?: ReactNode;
    external?: boolean;
  }>;
  Code?: ComponentType<{ children?: ReactNode }>;
  Strong?: ComponentType<{ children?: ReactNode }>;
}

export interface ArticleBodyProps {
  article: HelpArticle;
  className?: string;
  /** Heading blocks render at this level. Defaults to 3 (`h3`). */
  headingLevel?: number;
  components?: ArticleBodyComponents;
}

const HEADING = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

/** @experimental */
export function ArticleBody({
  article,
  className,
  headingLevel = 3,
  components,
}: ArticleBodyProps): ReactElement {
  return (
    <div className={className} data-docent-part="article-body">
      <HelpBlocks
        body={article.body}
        headingLevel={headingLevel}
        components={components}
      />
    </div>
  );
}

/** Markdown subset for an entry description. Not a public export. */
export function HelpMarkdown({
  text,
  headingLevel = 4,
}: {
  text: string;
  headingLevel?: number;
}): ReactElement {
  return <HelpBlocks body={[text]} headingLevel={headingLevel} />;
}

function HelpBlocks({
  body,
  headingLevel,
  components,
}: {
  body: readonly HelpBlock[];
  headingLevel: number;
  components?: ArticleBodyComponents;
}): ReactElement {
  const blocks = blocksFromHelp(body);
  return (
    <>
      {blocks.map((block, index) => (
        <BlockView
          key={blockKey(block, index)}
          block={block}
          headingLevel={headingLevel}
          components={components}
        />
      ))}
    </>
  );
}

function BlockView({
  block,
  headingLevel,
  components,
}: {
  block: Block;
  headingLevel: number;
  components?: ArticleBodyComponents;
}): ReactElement {
  if (block.type === "heading") {
    const Tag = headingTag(headingLevel);
    return (
      <Tag data-docent-part="article-heading">
        {renderInlines(block.children, components)}
      </Tag>
    );
  }
  if (block.type === "list") {
    const Tag = block.ordered ? "ol" : "ul";
    return (
      <Tag data-docent-part={block.ordered ? "article-steps" : "article-list"}>
        {block.items.map((item, index) => (
          <li key={inlineKey(item, index)}>
            {renderInlines(item, components)}
          </li>
        ))}
      </Tag>
    );
  }
  return <p>{renderInlines(block.children, components)}</p>;
}

function renderInlines(
  nodes: readonly Inline[],
  components: ArticleBodyComponents | undefined,
): ReactNode[] {
  return nodes.map((node, index) => (
    <InlineView
      key={inlineNodeKey(node, index)}
      node={node}
      components={components}
    />
  ));
}

function InlineView({
  node,
  components,
}: {
  node: Inline;
  components?: ArticleBodyComponents;
}): ReactElement {
  if (node.type === "text") return <Fragment>{node.value}</Fragment>;
  if (node.type === "code") {
    const Code = components?.Code ?? "code";
    return <Code>{node.value}</Code>;
  }
  if (node.type === "strong") {
    const Strong = components?.Strong ?? "strong";
    return <Strong>{renderInlines(node.children, components)}</Strong>;
  }
  return (
    <HelpLinkMark node={node} components={components}>
      {renderInlines(node.children, components)}
    </HelpLinkMark>
  );
}

function HelpLinkMark({
  node,
  components,
  children,
}: {
  node: Extract<Inline, { type: "link" }>;
  components?: ArticleBodyComponents;
  children?: ReactNode;
}): ReactElement {
  const ctx = useContext(HelpContext);
  if (components?.Link) {
    const Link = components.Link;
    return (
      <Link href={node.href} external={node.external}>
        {children}
      </Link>
    );
  }
  if (node.external) {
    return (
      <a href={node.href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  const AdapterLink = ctx?.Link;
  if (AdapterLink)
    return <AdapterLink href={node.href}>{children}</AdapterLink>;
  const navigate = ctx?.navigate;
  return (
    <a
      href={node.href}
      data-docent-navigate="internal"
      onClick={(event) => followInternal(event, node.href, navigate)}
    >
      {children}
    </a>
  );
}

function followInternal(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  navigate: ((href: string) => void) | undefined,
): void {
  if (!navigate || modifiedClick(event)) return;
  event.preventDefault();
  navigate(href);
}

function modifiedClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  );
}

function headingTag(level: number): (typeof HEADING)[number] {
  const index = Math.min(6, Math.max(1, Math.trunc(level))) - 1;
  return HEADING[index] ?? "h3";
}

function blockKey(block: Block, index: number): string {
  if (block.type === "list") return `list-${index}-${block.items.length}`;
  return `${block.type}-${index}-${inlineKey(block.children, 0)}`;
}

function inlineKey(nodes: readonly Inline[], index: number): string {
  const first = nodes[0];
  if (!first) return `empty-${index}`;
  if (first.type === "text" || first.type === "code")
    return `${first.type}-${index}-${first.value.slice(0, 24)}`;
  return `${first.type}-${index}`;
}

function inlineNodeKey(node: Inline, index: number): string {
  if (node.type === "text" || node.type === "code")
    return `${node.type}-${index}-${node.value.slice(0, 24)}`;
  if (node.type === "link") return `link-${index}-${node.href}`;
  return `strong-${index}`;
}
