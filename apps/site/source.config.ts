import { defineConfig } from "fumadocs-mdx/config";
import { shikiClassTransformer } from "./lib/shiki-classes";

export default defineConfig({
  mdxOptions: {
    // The docs use no code notations, so this replaces the default
    // notation transformers.
    rehypeCodeOptions: { transformers: [shikiClassTransformer] },
  },
});
