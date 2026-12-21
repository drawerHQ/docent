import { createMessages, type Messages } from "@drawerhq/docent-core";
import type { FocusRef } from "../types.js";

/** Swap the shell translator for the full catalogue before help UI reads it. */
export function bindCatalogue(focus: FocusRef): void {
  const gate = focus.current;
  if (gate.apply) return;
  gate.apply = (overrides?: Partial<Messages>) => {
    gate.translate = createMessages(overrides);
  };
  gate.apply(gate.overrides);
}
