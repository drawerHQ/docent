export const examples = [
  { name: "react-vite", label: "React (Vite)" },
  { name: "nextjs", label: "Next.js" },
  { name: "react-router", label: "React Router" },
  { name: "vue", label: "Vue" },
  { name: "svelte", label: "Svelte" },
  { name: "vanilla", label: "Vanilla" },
] as const;

export type ExampleName = (typeof examples)[number]["name"];

export function stackBlitzUrl(name: ExampleName): string {
  return `https://stackblitz.com/github/drawerHQ/docent/tree/main/examples/${name}`;
}
