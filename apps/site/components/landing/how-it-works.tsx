import type { ReactElement, ReactNode } from "react";
import { highlight } from "@/lib/highlight";
import { readSnippet } from "@/lib/snippets";
import { describeSample } from "@/snippets/describe";
import { OpenStepCheck } from "@/snippets/use-open";
import { CopyButton } from "./copy-button";
import { ShowInDemo } from "./show-in-demo";
import { Tabs } from "./tabs";

function Step({
  title,
  source,
  lang,
  code,
  children,
}: {
  title: string;
  source: string;
  lang: "ts" | "tsx";
  code: ReactNode;
  children?: ReactNode;
}): ReactElement {
  return (
    <div className="step">
      <div className="step-text">
        <h3>{title}</h3>
        {children}
      </div>
      <div className="site-code">
        <div className="code-tools">
          <span>{lang}</span>
          <CopyButton value={source} />
        </div>
        {code}
      </div>
    </div>
  );
}

/** What the panel shows for the registry in step 2. */
function PanelPreview({
  title,
  summary,
}: {
  title: string;
  summary: string;
}): ReactElement {
  return (
    <figure className="panel-preview">
      <div className="panel-preview-card">
        <p className="panel-preview-head">Help</p>
        <p className="panel-preview-group">Kit</p>
        <p className="panel-preview-row">
          <span className="panel-preview-badge" aria-hidden="true">
            1
          </span>
          <span>
            <strong>{title}</strong>
            <span>{summary}</span>
          </span>
        </p>
      </div>
      <figcaption>
        The panel row for that entry. Press Help on the demo above for the live
        one.
      </figcaption>
    </figure>
  );
}

/** On narrow screens the tail of the label is visually hidden, not removed,
    so the tab keeps its full accessible name. */
function TabLabel({
  n,
  text,
  tail,
}: {
  n: number;
  text: string;
  tail: string;
}): ReactElement {
  return (
    <>
      <span className="tab-step" aria-hidden="true">
        {n}
      </span>
      <span>
        {text}
        <span className="tab-tail"> {tail}</span>
      </span>
    </>
  );
}

export async function HowItWorks(): Promise<ReactElement> {
  const tag = readSnippet("tag.tsx");
  const describe = readSnippet("describe.ts");
  const open = readSnippet("open.tsx");
  const entry = describeSample.get("demo.add");
  if (!entry?.title || !entry.summary) {
    throw new Error("describe sample is missing demo.add");
  }
  const [tagCode, describeCode, openCode] = await Promise.all([
    highlight(tag, "tsx"),
    highlight(describe, "ts"),
    highlight(open, "tsx"),
  ]);
  return (
    <section aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <p className="section-lede">
        Three steps, all in your own code. The help text sits next to the
        controls it describes, so it changes in the same pull request.
      </p>
      <div className="how-tabs" data-help="site.how.steps">
        <Tabs
          label="Steps"
          items={[
            {
              key: "tag",
              label: <TabLabel n={1} text="Tag" tail="a control" />,
              panel: (
                <Step
                  title="Tag a control"
                  source={tag}
                  lang="tsx"
                  code={tagCode}
                >
                  <p>
                    Give each control a stable id with a data-help attribute.
                    This is the real Add item button from the demo.
                  </p>
                  <ShowInDemo id="demo.add" />
                </Step>
              ),
            },
            {
              key: "describe",
              label: <TabLabel n={2} text="Describe" tail="it" />,
              panel: (
                <Step
                  title="Describe it"
                  source={describe}
                  lang="ts"
                  code={describeCode}
                >
                  <p>
                    Add a registry entry for that id. This one titles the
                    control “{entry.title}”. docent check fails the build if a
                    tag has no entry.
                  </p>
                </Step>
              ),
            },
            {
              key: "open",
              label: <TabLabel n={3} text="Open" tail="help" />,
              panel: (
                <Step
                  title="Open help"
                  source={open}
                  lang="tsx"
                  code={openCode}
                >
                  <OpenStepCheck />
                  <PanelPreview title={entry.title} summary={entry.summary} />
                </Step>
              ),
            },
          ]}
        />
      </div>
    </section>
  );
}
