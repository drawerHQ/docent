import type { SessionHandle } from "../types.js";

interface HoverState {
  id: string | null;
  listeners: Set<() => void>;
}

const hovers = new WeakMap<SessionHandle, HoverState>();

function stateFor(session: SessionHandle): HoverState {
  const existing = hovers.get(session);
  if (existing) return existing;
  const created: HoverState = { id: null, listeners: new Set() };
  hovers.set(session, created);
  return created;
}

function emit(state: HoverState): void {
  for (const listener of state.listeners) listener();
}

function setHover(session: SessionHandle, id: string | null): void {
  const state = stateFor(session);
  if (state.id === id) return;
  state.id = id;
  emit(state);
}

export function clearHover(session: SessionHandle): void {
  setHover(session, null);
}

export function currentHover(session: SessionHandle): string | null {
  return stateFor(session).id;
}

export function subscribeHover(
  session: SessionHandle,
  listener: () => void,
): () => void {
  const state = stateFor(session);
  state.listeners.add(listener);
  return () => {
    state.listeners.delete(listener);
  };
}

/** Hover and focus on a topic row both point at its control. */
export function rowHoverHandlers(session: SessionHandle): {
  enter: EventListener;
  leave: EventListener;
} {
  const rowOf = (target: EventTarget | null) =>
    target instanceof Element
      ? target.closest("[data-docent-part='row']")
      : null;
  return {
    enter(event) {
      const row = rowOf(event.target);
      if (row) setHover(session, row.getAttribute("data-docent-id"));
    },
    leave(event) {
      const row = rowOf(event.target);
      if (!row) return;
      const related = (event as PointerEvent | FocusEvent).relatedTarget;
      if (related instanceof Node && row.contains(related)) return;
      setHover(session, null);
    },
  };
}
