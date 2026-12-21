"use client";

import type { HelpRegistry } from "@drawerhq/docent-core";
import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";

interface RegistryState {
  registry: HelpRegistry;
  setRegistry: (registry: HelpRegistry) => void;
  revision: number;
}

const RegistryContext = createContext<RegistryState | null>(null);

export function RegistryProvider({
  value,
  children,
}: {
  value: RegistryState;
  children: ReactNode;
}): ReactElement {
  return (
    <RegistryContext.Provider value={value}>
      {children}
    </RegistryContext.Provider>
  );
}

export function useSiteRegistry(): RegistryState {
  const value = useContext(RegistryContext);
  if (!value) {
    throw new Error("useSiteRegistry must be used inside the site shell");
  }
  return value;
}
