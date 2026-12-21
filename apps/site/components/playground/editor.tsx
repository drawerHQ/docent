"use client";

import type { HelpIssue } from "@drawerhq/docent-core";
import { type ReactElement, useEffect, useId, useState } from "react";
import {
  LuCheck,
  LuCircleAlert,
  LuCircleCheck,
  LuCopy,
  LuRotateCcw,
} from "react-icons/lu";
import { useSiteRegistry } from "@/components/site/registry";
import { issuePath } from "@/help/issues";
import siteRegistry from "@/help/registry";
import {
  applyScenario,
  type ScenarioName,
  scenarioRecord,
} from "@/help/scenario";

function sourceFor(scenario: ScenarioName): string {
  return JSON.stringify(scenarioRecord(scenario), null, 2);
}

function countEntries(text: string): number | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object"
      ? Object.keys(value).length
      : null;
  } catch {
    return null;
  }
}

export function RegistryEditor({
  scenario,
}: {
  scenario: ScenarioName;
}): ReactElement {
  const { setRegistry } = useSiteRegistry();
  const [text, setText] = useState(() => sourceFor(scenario));
  const [issues, setIssues] = useState<HelpIssue[]>([]);
  const [copied, setCopied] = useState(false);
  const labelId = useId();
  const statusId = useId();
  useEffect(() => {
    setText(sourceFor(scenario));
    setIssues([]);
    setRegistry(siteRegistry);
  }, [scenario, setRegistry]);

  const edited = text !== sourceFor(scenario);
  const entries = countEntries(text);

  return (
    <form
      className="registry-editor pg-editor"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <div className="pg-editor-head">
        <div>
          <h2 id={labelId}>Registry</h2>
          <p>
            The help text for this scenario. Change a title and press Help to
            see it.
          </p>
        </div>
        {/* role="status", not aria-live: Radix dialogs leave aria-live
            regions and their ancestors unhidden, and docent would then
            count the page as on screen behind a dialog. */}
        <p
          id={statusId}
          className="pg-status"
          data-state={issues.length > 0 ? "error" : "ok"}
          role="status"
        >
          {issues.length > 0 ? (
            <>
              <LuCircleAlert aria-hidden size={15} />
              {issues.length} {issues.length === 1 ? "problem" : "problems"}
            </>
          ) : (
            <>
              <LuCircleCheck aria-hidden size={15} />
              Valid
              {entries === null ? "" : ` · ${entries} entries`}
              {edited ? " · edited" : ""}
            </>
          )}
        </p>
      </div>
      <textarea
        data-help="play.editor.source"
        aria-labelledby={labelId}
        aria-describedby={statusId}
        spellCheck={false}
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const result = applyScenario(scenario, next);
          if (result.ok) {
            setIssues([]);
            setRegistry(result.registry);
            return;
          }
          setIssues(result.issues);
        }}
      />
      {issues.length > 0 ? (
        <ul className="issue-list" role="alert">
          {issues.map((issue) => (
            <li key={`${issue.code}:${issue.id ?? ""}:${issue.message}`}>
              {issuePath(issue)}: {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="pg-editor-actions">
        <button
          type="button"
          data-help="play.editor.copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? (
            <LuCheck aria-hidden size={15} />
          ) : (
            <LuCopy aria-hidden size={15} />
          )}
          <span role="status">{copied ? "Copied" : "Copy JSON"}</span>
        </button>
        <button
          type="button"
          data-help="play.editor.reset"
          disabled={!edited && issues.length === 0}
          onClick={() => {
            setText(sourceFor(scenario));
            setIssues([]);
            setRegistry(siteRegistry);
          }}
        >
          <LuRotateCcw aria-hidden size={15} />
          Reset
        </button>
      </div>
    </form>
  );
}
