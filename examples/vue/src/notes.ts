import { reactive } from "vue";
import {
  archiveLines,
  inboxLines,
  type Slip,
  seed,
  untitled,
  visibleSlips,
} from "./slips";

export type Density = "comfortable" | "compact";

export const notes = reactive({
  inbox: seed(inboxLines, "n"),
  archive: seed(archiveLines, "a"),
  query: "",
  density: "comfortable" as Density,
  confirm: false,
  nextId: 10,
});

function slipsFor(path: string): Slip[] {
  return path === "/archive" ? notes.archive : notes.inbox;
}

export function shownFor(path: string): Slip[] {
  return visibleSlips(slipsFor(path), notes.query);
}

export function addSlip(path: string): void {
  notes.nextId += 1;
  const list = slipsFor(path);
  list.unshift({
    id: `u${notes.nextId}`,
    text: untitled(list),
    pinned: false,
  });
}

export function togglePin(path: string, id: string): void {
  const slip = slipsFor(path).find((item) => item.id === id);
  if (slip) slip.pinned = !slip.pinned;
}
