import type { RawCandidate } from "./draft-find.js";
import { redactLiterals, redactProps } from "./draft-redact.js";

/** Facts about one control that a draft request is allowed to send. */
export interface DraftPayload {
  readonly ref: string;
  readonly file: string;
  readonly component: string;
  readonly element: string;
  readonly props: Readonly<Record<string, string | number | boolean>>;
  readonly text: string;
  /** Surrounding source. Omitted when the request was run with --no-context. */
  readonly context?: string;
}

export const DRAFT_SYSTEM_PROMPT: string = [
  "You draft help registry entries for untagged UI controls.",
  "Reply with a JSON array only, no markdown.",
  'Each element is {"ref":"<candidate ref>","id":"<id>","title":"<title>","summary":"<summary>"}.',
  "Ids must match the id pattern and use the project's existing areas.",
  "title and summary are plain text and non-empty.",
  "summary is at most 160 characters.",
  "Use only the candidate facts you are given.",
].join("\n");

export const DRAFT_BATCH_SIZE = 20;

export interface PreparedCandidate {
  readonly payload: DraftPayload;
  readonly redacted: number;
}

export function prepareDraftCandidate(
  candidate: RawCandidate,
  ref: string,
  includeContext = true,
): PreparedCandidate {
  const props = redactProps(candidate.props);
  const facts: DraftPayload = {
    ref,
    file: candidate.file,
    component: candidate.component,
    element: candidate.element,
    props: props.props,
    text: candidate.text,
  };
  if (!includeContext) return { payload: facts, redacted: props.count };
  const literals = redactLiterals(candidate.context);
  return {
    payload: { ...facts, context: literals.text },
    redacted: props.count + literals.count,
  };
}

export function areasOf(ids: readonly string[]): string[] {
  const areas = new Set<string>();
  for (const id of ids) {
    const dot = id.indexOf(".");
    if (dot > 0) areas.add(id.slice(0, dot));
  }
  return [...areas].sort();
}

export function draftUserMessage(input: {
  readonly idPattern: string;
  readonly ids: readonly string[];
  readonly areas: readonly string[];
  readonly area: string | undefined;
  readonly candidates: readonly DraftPayload[];
}): string {
  const lines = [
    `Id pattern: ${input.idPattern}`,
    "Existing ids:",
    ...(input.ids.length === 0 ? ["(none)"] : input.ids),
    `Existing areas: ${input.areas.length === 0 ? "(none)" : input.areas.join(", ")}`,
  ];
  if (input.area !== undefined) lines.push(`Required area: ${input.area}`);
  lines.push("Candidates:");
  for (const candidate of input.candidates) {
    lines.push(JSON.stringify(candidate));
  }
  return lines.join("\n");
}
