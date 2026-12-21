import { type ReactElement, useEffect, useState } from "react";
import { DomMatrix } from "./DomMatrix";
import { MODAL_ROUTES } from "./modal";
import { exposePerfHarness } from "./perf/harness";
import { PerfMap } from "./perf/PerfMap";
import { PerfPage } from "./perf/PerfPage";

export function App(): ReactElement {
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const read = () => setPath(window.location.pathname);
    window.addEventListener("popstate", read);
    window.addEventListener("docent-fixture-navigate", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("docent-fixture-navigate", read);
    };
  }, []);
  useEffect(() => {
    if (path.startsWith("/perf/")) {
      exposePerfHarness();
    }
  }, [path]);

  if (path === "/perf/500") {
    return <PerfPage count={500} />;
  }
  if (path === "/perf/1000") {
    return <PerfPage count={1000} />;
  }
  if (path === "/perf/map") {
    return <PerfMap />;
  }
  if (path === "/dom-matrix") {
    return <DomMatrix />;
  }
  if (path === "/remote") {
    return (
      <main>
        <h1>Remote help</h1>
        <button type="button" data-help="remote.topic">
          Remote
        </button>
      </main>
    );
  }
  const modalMatch = /^\/modal\/([^/]+)$/.exec(path);
  const modalName = modalMatch?.[1];
  if (modalName) {
    const Route = MODAL_ROUTES[modalName];
    if (Route) return <Route />;
  }

  return (
    <main>
      <h1>Fixtures</h1>
      <p>
        <a href="/dom-matrix">DOM matrix</a> (Phase 1b discovery cases)
      </p>
      <ul>
        {Object.keys(MODAL_ROUTES).map((name) => (
          <li key={name}>
            <a href={`/modal/${name}?probe=1`}>{name}</a>
          </li>
        ))}
      </ul>
      <button type="button" data-help="demo.button">
        Demo
      </button>
    </main>
  );
}
