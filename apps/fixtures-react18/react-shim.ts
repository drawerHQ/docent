// Mantine 9 uses React 19 context providers (`<Context value>`), `use`, and
// `useEffectEvent`. React 18 still renders a context object as a consumer.

import * as React18 from "react-18-base";
import {
  type Context,
  createElement,
  createContext as createRealContext,
  type ReactNode,
  useCallback,
  useContext as useRealContext,
  useRef,
} from "react-18-base";

const realContexts = new WeakMap<object, Context<unknown>>();

export * from "react-18-base";

export function createContext<T>(defaultValue: T): Context<T> {
  const context = createRealContext(defaultValue);
  function Provider(props: { value: T; children?: ReactNode }) {
    return createElement(
      context.Provider,
      { value: props.value },
      props.children,
    );
  }
  Provider.Provider = context.Provider;
  Provider.Consumer = context.Consumer;
  realContexts.set(Provider, context);
  return Provider as unknown as Context<T>;
}

export function useContext<T>(context: Context<T>): T {
  const real = realContexts.get(context);
  return useRealContext((real ?? context) as Context<T>);
}

export { useContext as use };

export function useEffectEvent<Args extends readonly unknown[], Result>(
  handler: (...args: Args) => Result,
): (...args: Args) => Result {
  const latest = useRef(handler);
  latest.current = handler;
  return useCallback((...args: Args) => latest.current(...args), []);
}

const base = React18 as unknown as Record<string, unknown> & {
  default?: Record<string, unknown>;
};
const react18 =
  typeof base.default?.useState === "function" ? base.default : base;
const shim: Record<string, unknown> = { ...react18 };
shim.createContext = createContext;
shim.useContext = useContext;
shim.use = useContext;
shim.useEffectEvent = useEffectEvent;
shim.default = shim;

export default shim;
