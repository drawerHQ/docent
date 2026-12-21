import {
  HelpButton,
  HelpOverlay,
  HelpPanel,
  HelpProvider,
} from "@drawerhq/docent-react";
import type { ReactElement } from "react";
import { describeSample } from "./describe";

export function OpenStep(): ReactElement {
  return (
    <HelpProvider content={describeSample} adapter={{ pathname: "/" }}>
      <HelpButton>Help</HelpButton>
      <HelpPanel />
      <HelpOverlay />
    </HelpProvider>
  );
}
