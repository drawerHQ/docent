export const site = {
  name: "docent",
  licence: "Apache-2.0",
  github: "https://github.com/drawerHQ/docent",
  npm: "https://www.npmjs.com/org/drawerhq",
  /** The collection docent belongs to. */
  drawer: "https://drawer.sh",
  description:
    "Tag the controls in your app. docent turns them into a live, numbered map of the current screen, with the help text next to each one.",
} as const;

export const frameworks = [
  { name: "react", label: "React" },
  { name: "nextjs", label: "Next.js" },
  { name: "react-router", label: "React Router" },
  { name: "vue", label: "Vue" },
  { name: "svelte", label: "Svelte" },
  { name: "vanilla", label: "Vanilla" },
] as const;

/** One install command per binding, as each quickstart gives it. */
export const installs = [
  {
    name: "react",
    label: "React",
    note: "React 18.3 or 19. Also Next.js and React Router.",
    command:
      "npm install @drawerhq/docent-core @drawerhq/docent-react @drawerhq/docent-theme",
  },
  {
    name: "vue",
    label: "Vue",
    note: "Vue 3.5 or later.",
    command:
      "npm install @drawerhq/docent-core @drawerhq/docent-vue @drawerhq/docent-theme",
  },
  {
    name: "svelte",
    label: "Svelte",
    note: "Svelte 5.",
    command:
      "npm install @drawerhq/docent-core @drawerhq/docent-svelte @drawerhq/docent-theme",
  },
  {
    name: "vanilla",
    label: "Vanilla",
    note: "Custom elements, with any framework or none.",
    command:
      "npm install @drawerhq/docent-core @drawerhq/docent-dom @drawerhq/docent-theme",
  },
] as const;
