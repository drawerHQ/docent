import {
  createHostManager,
  createScopeTracker,
  type HelpEntry,
  type HelpScope,
  installGuard,
  orderControls,
  type ScopeState,
  scanControls,
} from "@drawerhq/docent-core";

interface DocentProbeState {
  active: {
    reason: HelpScope["reason"];
    kind: HelpScope["kind"];
    label: string | null;
    modal: boolean;
  };
  topicIds: string[];
  pageHostInteractive: boolean;
  modalHostInteractive: boolean;
}

interface DocentProbe {
  state(): DocentProbeState;
  sync(): void;
  dispose(): void;
}

function helpLookup(id: string): HelpEntry {
  return { id, title: id, summary: id };
}

function topicIdsFor(state: ScopeState): string[] {
  const ids = new Set<string>();
  for (const root of state.roots) {
    const rows = orderControls(scanControls(root), { lookup: helpLookup });
    for (const row of rows) {
      if (row.kind === "topic") {
        ids.add(row.id);
      }
    }
  }
  return [...ids];
}

function placeBadge(
  host: HTMLElement,
  inst: {
    clip: { top: number; left: number } | null;
    rect: { top: number; left: number };
  },
  interactive: boolean,
): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("data-docent-nofocus", "");
  btn.style.position = "absolute";
  const top = inst.clip?.top ?? inst.rect.top;
  const left = inst.clip?.left ?? inst.rect.left;
  btn.style.top = `${top}px`;
  btn.style.left = `${left}px`;
  btn.style.width = "24px";
  btn.style.height = "24px";
  btn.style.padding = "0";
  btn.style.pointerEvents = interactive ? "auto" : "none";
  btn.style.background = "rgba(0,120,255,0.35)";
  btn.style.border = "1px solid #0078ff";
  host.append(btn);
  return btn;
}

function createDocentProbe(doc: Document): DocentProbe {
  const tracker = createScopeTracker();
  const hosts = createHostManager(doc);
  const guard = installGuard(doc);
  let state = tracker.update(doc);
  hosts.sync(state);

  const render = () => {
    state = tracker.update(doc);
    hosts.sync(state);
    const activeHost = hosts.hostFor(state.active);
    const pageHost = hosts.hostFor(state.scopes[0]);
    for (const h of [pageHost, activeHost]) {
      if (!h) {
        continue;
      }
      for (const child of [...h.element.children]) {
        if (child.hasAttribute("data-docent-nofocus")) {
          child.remove();
        }
      }
    }
    const hostEl = activeHost?.element;
    if (!hostEl) {
      return;
    }
    const interactive = activeHost?.interactive ?? false;
    for (const root of state.roots) {
      const scan = scanControls(root);
      for (const inst of scan.instances) {
        if (inst.state !== "visible" || inst.clip === null) {
          continue;
        }
        placeBadge(hostEl, inst, interactive);
      }
    }
    if (state.active.modal && activeHost) {
      const rows = orderControls(scanControls(state.active.element), {
        lookup: helpLookup,
      });
      const rowWrap = doc.createElement("div");
      rowWrap.style.position = "fixed";
      rowWrap.style.top = "8px";
      rowWrap.style.right = "8px";
      rowWrap.style.display = "flex";
      rowWrap.style.flexDirection = "column";
      rowWrap.style.gap = "4px";
      rowWrap.style.pointerEvents = interactive ? "auto" : "none";
      for (const row of rows) {
        if (row.kind !== "topic") {
          continue;
        }
        const b = doc.createElement("button");
        b.type = "button";
        b.textContent = row.id;
        b.setAttribute("data-docent-row", row.id);
        b.tabIndex = 0;
        rowWrap.append(b);
      }
      activeHost.element.append(rowWrap);
    }
  };

  render();

  return {
    state(): DocentProbeState {
      const pageHost = hosts.hostFor(state.scopes[0]);
      const activeHost = hosts.hostFor(state.active);
      return {
        active: {
          reason: state.active.reason,
          kind: state.active.kind,
          label: state.active.label,
          modal: state.active.modal,
        },
        topicIds: topicIdsFor(state),
        pageHostInteractive: pageHost?.interactive ?? false,
        modalHostInteractive: activeHost?.interactive ?? false,
      };
    },
    sync() {
      render();
    },
    dispose() {
      guard.uninstall();
      hosts.dispose();
      tracker.dispose();
    },
  };
}

declare global {
  interface Window {
    __docentProbe?: DocentProbe;
  }
}

export function mountProbeFromSearch(search: string): void {
  const enabled = new URLSearchParams(search).get("probe") === "1";
  if (!enabled) {
    return;
  }
  window.__docentProbe = createDocentProbe(document);
}
