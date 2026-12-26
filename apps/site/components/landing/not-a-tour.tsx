import type { ReactElement } from "react";
import { LuArrowRight, LuCheck, LuMinus } from "react-icons/lu";

const tour = [
  "Walks people through a fixed sequence, usually once.",
  "Gets skipped, then can't be found again.",
  "Points at selectors, so a redesign breaks it quietly.",
];

const map = [
  "Shows what is on this screen, whenever someone presses Help.",
  "Follows the dialog or drawer that is open.",
  "Lives in your code, and CI flags a tag without text.",
];

export function NotATour(): ReactElement {
  return (
    <section aria-labelledby="map-title">
      <h2 id="map-title">A map, not a tour</h2>
      <p className="section-lede">
        For apps people use every day: admin tools, dashboards, and data-heavy
        products full of forms, tables, dialogs, and toolbars. Your users don't
        need another walkthrough. They need to know what this button does, right
        now.
      </p>
      <div className="contrast">
        <div className="contrast-col">
          <h3>A product tour</h3>
          <ul>
            {tour.map((line) => (
              <li key={line}>
                <LuMinus aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div className="contrast-col contrast-docent">
          <h3>docent</h3>
          <ul>
            {map.map((line) => (
              <li key={line}>
                <LuCheck aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="contrast-more">
        <a href="/why">
          Why docent, and how it compares with tours and product{" "}
          <span className="nowrap">
            guides <LuArrowRight aria-hidden />
          </span>
        </a>
      </p>
    </section>
  );
}
