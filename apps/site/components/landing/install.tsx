import { Fragment, type ReactElement } from "react";
import { installs } from "@/lib/site";
import { CopyButton } from "./copy-button";
import { Tabs } from "./tabs";

function Command({ value }: { value: string }): ReactElement {
  // Each word is an inline block, so a long command wraps between packages.
  return (
    <code title={value}>
      {value.split(" ").map((word, index) => (
        <Fragment key={word}>
          {index > 0 ? " " : ""}
          <span>{word}</span>
        </Fragment>
      ))}
    </code>
  );
}

export function Install({ className }: { className?: string }): ReactElement {
  return (
    <div
      className={["install", className].filter(Boolean).join(" ")}
      data-help="site.hero.install"
    >
      <Tabs
        label="Install for your framework"
        items={installs.map((install) => ({
          key: install.name,
          label: install.label,
          panel: (
            <>
              <div className="install-line">
                <Command value={install.command} />
                <CopyButton install value={install.command} />
              </div>
              <p className="install-note">{install.note}</p>
            </>
          ),
        }))}
      />
    </div>
  );
}
