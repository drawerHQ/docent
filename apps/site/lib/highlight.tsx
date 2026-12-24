import { highlight as highlightCode } from "fumadocs-core/highlight";
import type { ReactNode } from "react";
import { CodePre } from "@/components/docs/code-block";
import { shikiClassTransformer } from "./shiki-classes";

/** Highlights a snippet on the server, with colours as classes. */
export function highlight(code: string, lang: string): Promise<ReactNode> {
  return highlightCode(code.replace(/\n$/, ""), {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
    tabindex: false,
    transformers: [shikiClassTransformer],
    components: { pre: CodePre },
  });
}
