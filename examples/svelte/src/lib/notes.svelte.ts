import {
  archiveLines,
  inboxLines,
  type Slip,
  seed,
  untitled,
  visibleSlips,
} from "./slips";

export type Density = "comfortable" | "compact";
export type View = "inbox" | "archive";

class Notes {
  inbox = $state<Slip[]>(seed(inboxLines, "n"));
  archive = $state<Slip[]>(seed(archiveLines, "a"));
  query = $state("");
  density = $state<Density>("comfortable");
  confirm = $state(false);
  nextId = 10;

  shown(view: View): Slip[] {
    const slips = view === "archive" ? this.archive : this.inbox;
    return visibleSlips(slips, this.query);
  }

  add(view: View): void {
    this.nextId += 1;
    const slips = view === "archive" ? this.archive : this.inbox;
    const note: Slip = {
      id: `u${this.nextId}`,
      text: untitled(slips),
      pinned: false,
    };
    if (view === "archive") this.archive = [note, ...this.archive];
    else this.inbox = [note, ...this.inbox];
  }

  pin(view: View, id: string): void {
    const update = (slips: Slip[]): Slip[] =>
      slips.map((slip) =>
        slip.id === id ? { ...slip, pinned: !slip.pinned } : slip,
      );
    if (view === "archive") this.archive = update(this.archive);
    else this.inbox = update(this.inbox);
  }
}

export const notes = new Notes();
