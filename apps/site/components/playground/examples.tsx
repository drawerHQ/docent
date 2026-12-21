import type { ReactElement } from "react";
import type { IconType } from "react-icons";
import { LuArrowUpRight } from "react-icons/lu";
import {
  SiJavascript,
  SiNextdotjs,
  SiReact,
  SiReactrouter,
  SiSvelte,
  SiVuedotjs,
} from "react-icons/si";
import { type ExampleName, examples, stackBlitzUrl } from "@/lib/examples";

const icons: Record<ExampleName, IconType> = {
  "react-vite": SiReact,
  nextjs: SiNextdotjs,
  "react-router": SiReactrouter,
  vue: SiVuedotjs,
  svelte: SiSvelte,
  vanilla: SiJavascript,
};

// docent check reads data-help as a literal, so each link keeps its own id.
const help = {
  "react-vite": "play.example.react-vite",
  nextjs: "play.example.nextjs",
  "react-router": "play.example.react-router",
  vue: "play.example.vue",
  svelte: "play.example.svelte",
  vanilla: "play.example.vanilla",
} as const satisfies Record<ExampleName, `play.example.${string}`>;

function ExampleLink({ name }: { name: ExampleName }): ReactElement {
  const Icon = icons[name];
  const label = examples.find((example) => example.name === name)?.label;
  const href = stackBlitzUrl(name);
  const content = (
    <>
      <Icon aria-hidden size={20} />
      <span>{label}</span>
      <LuArrowUpRight aria-hidden className="pg-ext" />
    </>
  );
  switch (help[name]) {
    case "play.example.react-vite":
      return (
        <a data-help="play.example.react-vite" href={href}>
          {content}
        </a>
      );
    case "play.example.nextjs":
      return (
        <a data-help="play.example.nextjs" href={href}>
          {content}
        </a>
      );
    case "play.example.react-router":
      return (
        <a data-help="play.example.react-router" href={href}>
          {content}
        </a>
      );
    case "play.example.vue":
      return (
        <a data-help="play.example.vue" href={href}>
          {content}
        </a>
      );
    case "play.example.svelte":
      return (
        <a data-help="play.example.svelte" href={href}>
          {content}
        </a>
      );
    case "play.example.vanilla":
      return (
        <a data-help="play.example.vanilla" href={href}>
          {content}
        </a>
      );
  }
}

export function ExampleLinks(): ReactElement {
  return (
    <section className="example-links" aria-labelledby="pg-examples-title">
      <h2 id="pg-examples-title">Open a full app in StackBlitz</h2>
      <p>
        The same small notes app in each framework, with docent wired in and
        ready to edit in your browser.
      </p>
      <ul>
        {examples.map((example) => (
          <li key={example.name}>
            <ExampleLink name={example.name} />
          </li>
        ))}
      </ul>
    </section>
  );
}
