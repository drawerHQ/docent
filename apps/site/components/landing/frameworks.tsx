import type { ReactElement } from "react";
import {
  SiJavascript,
  SiNextdotjs,
  SiReact,
  SiReactrouter,
  SiSvelte,
  SiVuedotjs,
} from "react-icons/si";
import { frameworks } from "@/lib/site";

const icons = {
  react: SiReact,
  nextjs: SiNextdotjs,
  "react-router": SiReactrouter,
  vue: SiVuedotjs,
  svelte: SiSvelte,
  vanilla: SiJavascript,
};

export function Frameworks(): ReactElement {
  return (
    <nav
      className="frameworks"
      aria-label="Framework quickstarts"
      data-help="site.frameworks"
    >
      <span>Works with</span>
      <ul className="framework-grid">
        {frameworks.map((framework) => {
          const Icon = icons[framework.name];
          return (
            <li key={framework.name}>
              <a href={`/docs/quickstart/${framework.name}`}>
                <Icon aria-hidden size={23} />
                {framework.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
