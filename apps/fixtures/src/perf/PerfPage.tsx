import type { ReactElement } from "react";

export function PerfPage({ count }: { count: number }): ReactElement {
  const groups = Math.ceil(count / 50);
  const nodes: ReactElement[] = [];
  let id = 0;
  for (let g = 0; g < groups; g += 1) {
    const slice: ReactElement[] = [];
    for (let i = 0; i < 50 && id < count; i += 1, id += 1) {
      const label = id % 17 === 0 ? "perf.repeat" : `perf.ctrl.${id}`;
      slice.push(
        <button key={id} type="button" data-help={label} style={{ margin: 4 }}>
          {id}
        </button>,
      );
    }
    nodes.push(
      <section
        key={g}
        style={{
          height: 200,
          overflow: "auto",
          border: "1px solid #ccc",
          marginBottom: 8,
          padding: 4,
        }}
      >
        {slice}
      </section>,
    );
  }
  return (
    <div style={{ fontFamily: "system-ui" }}>
      <header
        style={{ position: "sticky", top: 0, background: "#fff", padding: 8 }}
      >
        <button type="button" data-help="global.perf.menu">
          Menu
        </button>
        <button type="button" data-help="global.perf.search">
          Search
        </button>
      </header>
      <main style={{ height: 480, overflow: "auto", padding: 8 }}>{nodes}</main>
    </div>
  );
}
