"use client";

import type { ReactElement } from "react";
import { OpenStep } from "./open";

export function OpenStepCheck(): ReactElement | null {
  if (typeof OpenStep !== "function") return null;
  return (
    <p>
      Mount the provider with a help button, the panel, and the overlay.
      Pressing Help numbers every tagged control on the screen.
    </p>
  );
}
