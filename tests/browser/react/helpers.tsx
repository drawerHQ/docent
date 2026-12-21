import { defineHelp, type HelpRegistry } from "@drawerhq/docent-core";
import type { ReactElement } from "react";
import { page, userEvent } from "vitest/browser";
import {
  HelpButton,
  HelpOverlay,
  HelpPanel,
  HelpProvider,
  type HelpProviderProps,
} from "../../../packages/react/src/index.ts";

export function registry(
  entries: Record<
    string,
    {
      title: string;
      summary: string;
      parent?: string;
      level?: "screen" | "section" | "control";
    }
  >,
): HelpRegistry {
  return defineHelp(entries);
}

interface DocentLocator {
  click: () => Promise<void>;
  hover: () => Promise<void>;
  focus: () => Promise<void>;
  press: (key: string) => Promise<void>;
}

function element(selector: string): HTMLElement {
  const found = document.querySelector(selector);
  if (!(found instanceof HTMLElement)) {
    throw new Error(`missing ${selector}`);
  }
  return found;
}

/** CSS query against the document. Hosts are portaled outside the render container. */
export function css(selector: string): DocentLocator {
  return {
    click: () => page.elementLocator(element(selector)).click(),
    hover: () => page.elementLocator(element(selector)).hover(),
    focus: async () => {
      element(selector).focus();
    },
    press: async (key) => {
      element(selector).focus();
      await userEvent.keyboard(`{${key}}`);
    },
  };
}

export function Shell({
  children,
  content,
  ...rest
}: HelpProviderProps): ReactElement {
  return (
    <HelpProvider content={content} {...rest}>
      {children}
      <HelpButton />
      <HelpPanel />
      <HelpOverlay />
    </HelpProvider>
  );
}
