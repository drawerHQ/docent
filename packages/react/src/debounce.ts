import { useEffect, useState } from "react";

/** Returns `value` after it has stayed unchanged for `wait` milliseconds. */
export function useDebounced(value: string, wait: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), wait);
    return () => window.clearTimeout(id);
  }, [value, wait]);
  return debounced;
}
