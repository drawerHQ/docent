import type { ReactElement } from "react";
import { useHelpContext } from "./context.js";
import { loadHelpMode } from "./load.js";
import type { HelpButtonProps } from "./types.js";

export function HelpButton({
  children,
  className,
}: HelpButtonProps): ReactElement {
  const { api, panelId, panelReady, prefetch, focus } = useHelpContext();
  const open = api.state.open;
  const prefetchOnIntent = () => {
    if (prefetch === "hover") void loadHelpMode();
  };
  return (
    <button
      type="button"
      className={className}
      dir={api.direction}
      data-docent-part="button"
      aria-expanded={open}
      aria-controls={open && panelReady ? panelId : undefined}
      aria-label={api.t("panel.title")}
      onClick={(event) => {
        if (open) {
          api.close();
          return;
        }
        const gate = focus.current;
        gate.opener = event.currentTarget;
        gate.heading = event.detail === 0;
        gate.store.open();
      }}
      onFocus={prefetchOnIntent}
      onPointerEnter={prefetchOnIntent}
    >
      {children ?? api.t("panel.title")}
    </button>
  );
}
