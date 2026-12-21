export interface Slip {
  id: string;
  text: string;
  pinned: boolean;
}

export const inboxLines = [
  "Measure the north window before ordering cloth.",
  "Ask the binder about cream endpapers.",
  "Leave the blue pencil in the drawer.",
] as const;

export const archiveLines = [
  "Returned the sample board to the mill.",
  "Copied the margin marks into the ledger.",
] as const;

export function seed(lines: readonly string[], prefix: string): Slip[] {
  return lines.map((text, index) => ({
    id: `${prefix}${index + 1}`,
    text,
    pinned: false,
  }));
}

export function visibleSlips(slips: readonly Slip[], query: string): Slip[] {
  const needle = query.trim().toLowerCase();
  return slips
    .filter((slip) => needle === "" || slip.text.toLowerCase().includes(needle))
    .slice()
    .sort((left, right) => Number(right.pinned) - Number(left.pinned));
}

export function untitled(slips: readonly Slip[]): string {
  const count = slips.filter((slip) =>
    slip.text.startsWith("Untitled slip"),
  ).length;
  return count === 0 ? "Untitled slip" : `Untitled slip ${count + 1}`;
}
