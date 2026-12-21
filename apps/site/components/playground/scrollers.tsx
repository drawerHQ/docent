import type { ReactElement } from "react";

export function ScrollersScenario(): ReactElement {
  return (
    <div className="play-panel">
      <h2>Scrollers</h2>
      <div className="scroller-outer">
        <div className="sticky-bar">
          <button type="button" data-help="play.scrollers.sticky">
            Sticky title
          </button>
        </div>
        <div className="scroller-inner">
          <button type="button" data-help="play.scrollers.mid">
            Middle marker
          </button>
          <div className="spacer" />
          <button type="button" data-help="play.scrollers.far">
            Far marker
          </button>
        </div>
      </div>
    </div>
  );
}
