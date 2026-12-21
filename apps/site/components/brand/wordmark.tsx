import type { ReactElement } from "react";
import { Mark } from "./mark";
import "./wordmark.css";

/**
 * The mark and the name as one inline lockup. The mark is sized in em and
 * sits on the text baseline, so the control's square lines up with the
 * letters and the badge rises above them like an ascender.
 */
export function Wordmark(): ReactElement {
  return (
    <span className="lockup">
      <Mark size={24} />
      <span className="lockup-name">docent</span>
    </span>
  );
}
