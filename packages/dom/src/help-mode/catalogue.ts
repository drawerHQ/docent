import { createMessages, type Messages } from "@drawerhq/docent-core";
import type { FocusGate } from "../types.js";

/** Swap the shell translator for the full catalogue before help UI reads it. */
export function bindCatalogue(focus: FocusGate): void {
  if (focus.apply) return;
  focus.apply = (overrides?: Partial<Messages>) => {
    focus.translate = createMessages(overrides);
  };
  focus.apply(focus.overrides);
}
