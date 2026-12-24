import type { ReactElement } from "react";
import {
  type ComparisonCell,
  type ComparisonRow,
  comparisonChecked,
  comparisonRows,
} from "@/lib/comparison";

const tools = [
  { key: "docent", label: "docent", href: undefined },
  {
    key: "driver",
    label: "Driver.js hints",
    href: "https://driverjs.com/docs/hints",
  },
  {
    key: "intro",
    label: "Intro.js hints",
    href: "https://introjs.com/docs/hints/api",
  },
  {
    key: "helpLayer",
    label: "HelpLayer",
    href: "https://github.com/Y1-Effy/HelpLayer",
  },
] as const satisfies readonly {
  key: Exclude<keyof ComparisonRow, "topic">;
  label: string;
  href: string | undefined;
}[];

const others = tools.filter((tool) => tool.key !== "docent");

function Cell({ cell }: { cell: ComparisonCell }): ReactElement {
  if (cell.text === "—") {
    return (
      <span className="compare-none">
        <span aria-hidden="true">—</span>
        <span className="sr-only">No published fact</span>
      </span>
    );
  }
  if (!cell.href) return <>{cell.text}</>;
  const external = cell.href.startsWith("http");
  return (
    <a href={cell.href} {...(external ? { rel: "noreferrer" } : {})}>
      {cell.text}
    </a>
  );
}

function ToolName({ tool }: { tool: (typeof tools)[number] }): ReactElement {
  if (!tool.href) return <>{tool.label}</>;
  return (
    <a href={tool.href} rel="noreferrer">
      {tool.label}
    </a>
  );
}

/** Wide screens: one table. */
function CompareTable(): ReactElement {
  return (
    <div className="table-scroll compare-table">
      <table>
        <caption className="sr-only">Help tools compared</caption>
        <thead>
          <tr>
            <th scope="col">Topic</th>
            {tools.map((tool) => (
              <th scope="col" key={tool.key}>
                <ToolName tool={tool} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comparisonRows.map((row) => (
            <tr key={row.topic}>
              <th scope="row">{row.topic}</th>
              {tools.map((tool) => (
                <td key={tool.key}>
                  <Cell cell={row[tool.key]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Narrow screens: one list of topics with docent's answers. A single switch
    adds the other tools to every topic; it is plain CSS, so it needs no
    script. */
function CompareList(): ReactElement {
  return (
    <div className="compare-cards">
      <label className="compare-switch">
        <input type="checkbox" />
        Show Driver.js, Intro.js and HelpLayer
      </label>
      <ul>
        {comparisonRows.map((row) => (
          <li key={row.topic}>
            <h3>{row.topic}</h3>
            <p className="compare-card-docent">
              <span className="compare-card-tool">docent</span>
              <Cell cell={row.docent} />
            </p>
            <dl>
              {others.map((tool) => (
                <div key={tool.key}>
                  <dt>{tool.label}</dt>
                  <dd>
                    <Cell cell={row[tool.key]} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Comparison(): ReactElement {
  return (
    <section aria-labelledby="comparison-title">
      <h2 id="comparison-title">Comparison</h2>
      <p className="section-lede">
        Checked on {comparisonChecked}. Every cell links to its source: the
        project's own docs or repository, or for docent, the docs page or demo
        that shows it. A dash means we found no published fact.
      </p>
      <CompareTable />
      <CompareList />
    </section>
  );
}
