import {
  type BadgePlacement,
  type ControlTopic,
  type Host,
  type IndexRow,
  type Rect,
  toHostSpace,
} from "@drawerhq/docent-core";
import {
  type ReactElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type {
  HelpOverlayViewProps,
  HelpSessionView,
  HelpTranslate,
  HelpView,
} from "../types.js";
import { activateBadge, findTopic } from "./actions.js";
import { placeBadgesClearOf, sameRect, watchPanels } from "./badges.js";
import { bindCatalogue } from "./catalogue.js";
import { handleDocentClick } from "./clicks.js";
import { Descriptions } from "./describe.js";
import { useHoverId } from "./hover.js";
import { TopicList } from "./rows.js";
import { ScopeIndexHost } from "./scope-index-host.js";

function highlightedClip(
  rows: readonly IndexRow[],
  highlightId: string | null,
  highlightIndex: number,
  hoverId: string | null,
): Rect | null {
  const id = hoverId ?? highlightId;
  if (!id) return null;
  const row = findTopic(rows, id);
  if (!row) return null;
  const selected = !hoverId || hoverId === highlightId;
  const inst = selected
    ? (row.instances[highlightIndex] ?? row.primary)
    : row.primary;
  return inst.clip;
}

/** One read per session. The stylesheet default is 24px. */
function readBadgeSize(doc: Document): number {
  const probe = doc.createElement("div");
  probe.style.width = "var(--docent-badge-size, 24px)";
  doc.documentElement.append(probe);
  const raw = doc.defaultView?.getComputedStyle(probe).width ?? "";
  probe.remove();
  const size = Number.parseFloat(raw);
  return Number.isFinite(size) && size > 0 ? size : 24;
}

function BadgeButton({
  placement,
  n,
  interactive,
  size,
}: {
  placement: BadgePlacement;
  n: number;
  interactive: boolean;
  size: number;
}): ReactElement {
  return (
    <button
      type="button"
      data-docent-part="badge"
      data-docent-nofocus=""
      data-docent-id={placement.id}
      tabIndex={-1}
      aria-hidden="true"
      ref={(el) => {
        if (!el) return;
        el.style.position = "absolute";
        el.style.left = `${placement.x}px`;
        el.style.top = `${placement.y}px`;
        el.style.width = `${size}px`;
        el.style.height = `${size}px`;
        el.style.pointerEvents = interactive ? "auto" : "none";
      }}
    >
      {n}
    </button>
  );
}

function OutlineBox({
  clip,
  host,
}: {
  clip: Rect;
  host: Element;
}): ReactElement {
  return (
    <div
      data-docent-part="outline"
      aria-hidden="true"
      ref={(el) => {
        if (!el) return;
        const start = toHostSpace({ x: clip.left, y: clip.top }, host);
        const end = toHostSpace(
          { x: clip.left + clip.width, y: clip.top + clip.height },
          host,
        );
        el.style.position = "absolute";
        el.style.left = `${start.x}px`;
        el.style.top = `${start.y}px`;
        el.style.width = `${Math.max(end.x - start.x, 0)}px`;
        el.style.height = `${Math.max(end.y - start.y, 0)}px`;
        el.style.pointerEvents = "none";
      }}
    />
  );
}

function ScopeIndex({
  rows,
  t,
  direction,
  getState,
  selectTopic,
  session,
  highlightId,
}: {
  rows: readonly IndexRow[];
  t: HelpTranslate;
  direction: "ltr" | "rtl";
  getState: HelpOverlayViewProps["getState"];
  selectTopic: (row: ControlTopic) => void;
  session: HelpSessionView;
  highlightId: string | null;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement | null>(null);
  const handler = useRef<(event: Event) => void>(() => {});
  handler.current = (event: Event) => {
    const root = ref.current;
    if (!root) return;
    handleDocentClick(event, root, {
      rows,
      getState,
      selectTopic,
      session,
      onDisclose: () => setOpen((value) => !value),
    });
  };

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const listener = (event: Event) => handler.current(event);
    root.addEventListener("click", listener);
    return () => root.removeEventListener("click", listener);
  }, []);

  return (
    <section
      ref={ref}
      data-docent-ui=""
      data-docent-part="scope-index"
      // biome-ignore lint/a11y/noRedundantRoles: spec 2a section 5.3 requires role="region"
      role="region"
      aria-label={t("panel.title")}
      dir={direction}
    >
      <button
        type="button"
        data-docent-part="button"
        data-docent-action="disclose"
        aria-expanded={open}
      >
        {t("panel.title")}
      </button>
      {open ? (
        <TopicList
          rows={rows}
          readOnly={false}
          t={t}
          highlightId={highlightId}
          globalExpanded={session.globalExpanded}
          onToggleGlobal={() =>
            session.setGlobalExpanded(!session.globalExpanded)
          }
          articles={session.articles}
          icon={session.icon}
        />
      ) : null}
    </section>
  );
}

function HostLayer({
  host,
  view,
  className,
  showBadges,
  clip,
  direction,
  t,
  getState,
  selectTopic,
  session,
  highlightId,
  badgeSize,
}: {
  host: Host;
  view: HelpView;
  className?: string;
  showBadges: boolean;
  clip: Rect | null;
  direction: "ltr" | "rtl";
  t: HelpTranslate;
  getState: HelpOverlayViewProps["getState"];
  selectTopic: (row: ControlTopic) => void;
  session: HelpSessionView;
  highlightId: string | null;
  badgeSize: number;
}): ReactElement {
  const rows = view.snapshot.rows;
  const [obstacle, setObstacle] = useState<Rect | null>(null);
  const onBox = useCallback((box: Rect | null) => {
    setObstacle((prev) => (sameRect(prev, box) ? prev : box));
  }, []);
  // Repaint when docent's panel appears, moves on screen or resizes, so no
  // badge is left on it.
  const [, repaint] = useState(0);
  const panels = useRef<ReturnType<typeof watchPanels> | null>(null);
  useEffect(() => {
    panels.current ??= watchPanels(host.element.ownerDocument, () =>
      repaint((n) => n + 1),
    );
    panels.current.sync();
  });
  useEffect(
    () => () => {
      panels.current?.stop();
      panels.current = null;
    },
    [],
  );
  const modalHost =
    host.interactive &&
    host.scope.modal &&
    host.scope.kind !== "page" &&
    host.scope.key === view.snapshot.scope.active.key;
  const placements = showBadges
    ? placeBadgesClearOf(
        rows,
        { host: host.element, direction, size: badgeSize },
        modalHost ? obstacle : null,
        host.scope.kind === "page",
      )
    : [];
  const handler = useRef<(event: Event) => void>(() => {});
  handler.current = (event: Event) => {
    if (!host.interactive) return;
    const target = event.target;
    if (!(target instanceof Element) || !host.element.contains(target)) return;
    const badge = target.closest("[data-docent-part='badge']");
    if (!(badge instanceof HTMLElement)) return;
    const row = findTopic(rows, badge.getAttribute("data-docent-id"));
    if (row) activateBadge(row, selectTopic);
  };

  useEffect(() => {
    if (!host.interactive) return;
    const listener = (event: Event) => handler.current(event);
    host.element.addEventListener("click", listener);
    return () => host.element.removeEventListener("click", listener);
  }, [host.element, host.interactive]);

  const layer = (
    <div
      className={className}
      dir={direction}
      ref={(el) => {
        if (el) el.style.pointerEvents = "none";
      }}
    >
      {clip ? <OutlineBox clip={clip} host={host.element} /> : null}
      {placements.map((placement) => {
        const row = findTopic(rows, placement.id);
        return (
          <BadgeButton
            key={placement.id}
            placement={placement}
            n={row?.n ?? placement.n}
            interactive={host.interactive}
            size={badgeSize}
          />
        );
      })}
    </div>
  );

  return (
    <>
      {createPortal(layer, host.element)}
      {modalHost ? (
        <ScopeIndexHost scopeElement={host.scope.element} onBox={onBox}>
          <ScopeIndex
            rows={rows}
            t={t}
            direction={direction}
            getState={getState}
            selectTopic={selectTopic}
            session={session}
            highlightId={highlightId}
          />
        </ScopeIndexHost>
      ) : null}
    </>
  );
}

export function HelpOverlayView({
  className,
  view,
  state,
  t,
  direction,
  getState,
  selectTopic,
  session,
  describe,
  focus,
}: HelpOverlayViewProps): ReactElement | null {
  bindCatalogue(focus);
  const [badgeSize] = useState(() =>
    typeof document === "undefined" ? 24 : readBadgeSize(document),
  );
  const hoverId = useHoverId();
  const descriptionId = useId();
  const pageHost =
    view?.hosts.find((host) => host.scope.kind === "page")?.element ?? null;
  const clip = view
    ? highlightedClip(
        view.snapshot.rows,
        state.highlightId,
        state.highlightIndex,
        hoverId,
      )
    : null;
  return (
    <>
      {describe ? (
        <Descriptions
          id={descriptionId}
          rows={view?.snapshot.rows ?? []}
          host={pageHost}
        />
      ) : null}
      {view
        ? view.hosts.map((host) => (
            <HostLayer
              key={host.scope.key}
              host={host}
              view={view}
              className={className}
              showBadges={state.showBadges}
              clip={clip}
              direction={direction}
              t={t}
              getState={getState}
              selectTopic={selectTopic}
              session={session}
              highlightId={state.highlightId}
              badgeSize={badgeSize}
            />
          ))
        : null}
    </>
  );
}
