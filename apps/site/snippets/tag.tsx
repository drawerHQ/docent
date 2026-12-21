import type { ReactElement } from "react";

export function TagStep({ onAdd }: { onAdd: () => void }): ReactElement {
  return (
    <button type="button" data-help="demo.add" onClick={onAdd}>
      Add item
    </button>
  );
}
