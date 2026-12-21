import type { HelpIssue } from "@drawerhq/docent-core";

/** A JSON-pointer-like path for a validation issue. `$` when the value is not an entry. */
export function issuePath(issue: HelpIssue): string {
  if (!issue.id) return "$";
  const field = /Field "([^"]+)"/.exec(issue.message);
  if (field?.[1]) return `${issue.id}.${field[1]}`;
  if (issue.message.startsWith("Title")) return `${issue.id}.title`;
  if (issue.message.startsWith("Summary")) return `${issue.id}.summary`;
  const item = /Item (\d+)/.exec(issue.message);
  const itemNumber = item?.[1];
  if (itemNumber) {
    return `${issue.id}.items[${Number(itemNumber) - 1}]`;
  }
  if (issue.message.startsWith("Parent")) return `${issue.id}.parent`;
  return issue.id;
}
