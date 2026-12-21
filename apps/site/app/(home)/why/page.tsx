import type { Metadata } from "next";
import type { ReactElement } from "react";
import type { IconType } from "react-icons";
import {
  LuArrowRight,
  LuBookX,
  LuCodeXml,
  LuEyeOff,
  LuHand,
  LuListOrdered,
  LuMousePointerClick,
  LuRoute,
  LuUnplug,
} from "react-icons/lu";
import { Closing } from "@/components/landing/closing";
import "../../landing.css";

export const metadata: Metadata = {
  title: "Why docent: in-app help that people ask for",
  description:
    "Most in-app guidance is built to be shown once. docent is built to be asked for, on any screen, at any time. How it differs from product tours, product-guide platforms, and help widgets.",
};

interface Point {
  Icon: IconType;
  title: string;
  body: string;
}

const problems: Point[] = [
  {
    Icon: LuRoute,
    title: "Tours are shown once",
    body: "A first-run tour walks people through a fixed path before they need it. Weeks later, stuck on one field, there is nothing to ask.",
  },
  {
    Icon: LuBookX,
    title: "Docs live somewhere else",
    body: "A help centre in another tab describes the product in general. It can't point at the control on this screen, in this dialog.",
  },
  {
    Icon: LuUnplug,
    title: "Help drifts from the UI",
    body: "Help written in a separate tool, against CSS selectors, breaks quietly when the interface changes. Nobody notices until a user does.",
  },
];

const principles: Point[] = [
  {
    Icon: LuHand,
    title: "Asked for, not pushed",
    body: "Nothing appears until someone presses Help. Then it answers for the screen they are on, as often as they need it.",
  },
  {
    Icon: LuListOrdered,
    title: "The whole screen, not one step",
    body: "Every tagged control gets a number and a row in one index, built from the controls that are mounted right now. Open a dialog and the index switches to it.",
  },
  {
    Icon: LuCodeXml,
    title: "Owned by the code",
    body: "A data-help id on the control and its text in a registry file. Both change in the same pull request, and docent check fails CI on a tag with no text.",
  },
  {
    Icon: LuMousePointerClick,
    title: "Out of the way",
    body: "The app stays usable with help on. docent makes no network requests of its own, keeps no analytics, and aims at WCAG 2.2 AA.",
  },
];

interface Category {
  name: string;
  examples: { label: string; href: string }[];
  what: string;
  goodFor: string;
  difference: string;
}

const categories: Category[] = [
  {
    name: "Product tours",
    examples: [
      { label: "Intro.js", href: "https://introjs.com/" },
      { label: "Shepherd.js", href: "https://shepherdjs.dev/" },
      { label: "Driver.js", href: "https://driverjs.com/" },
    ],
    what: "A sequence of steps that highlights one element at a time, in an order the author chose.",
    goodFor: "First-run onboarding and announcing a new feature.",
    difference:
      "docent has no sequence. It shows every tagged control on the current screen at once, whenever someone asks, and it follows dialogs and drawers.",
  },
  {
    name: "Product-guide platforms",
    examples: [
      { label: "Pendo", href: "https://www.pendo.io/" },
      { label: "WalkMe", href: "https://www.walkme.com/" },
      { label: "Whatfix", href: "https://whatfix.com/" },
      { label: "Appcues", href: "https://www.appcues.com/" },
    ],
    what: "Hosted suites with a no-code editor, targeting, and analytics. Tips, tours, and resource centres are authored outside the code and anchored by selector or URL.",
    goodFor:
      "Product and customer teams who publish guidance without a deploy and measure it.",
    difference:
      "docent's text lives in your repository and is reviewed like code. It is an open-source library with no hosted service, no script from a vendor, and no tracking.",
  },
  {
    name: "Help widgets and knowledge bases",
    examples: [
      {
        label: "Zendesk Web Widget",
        href: "https://developer.zendesk.com/api-reference/widget/help-center-api/",
      },
      {
        label: "HelpDocs Lighthouse",
        href: "https://www.helpdocs.io/lighthouse/",
      },
      {
        label: "KnowledgeOwl",
        href: "https://support.knowledgeowl.com/help/widget-contextual-help-overview",
      },
    ],
    what: "A launcher that searches help-centre articles, often suggesting some for the current URL.",
    goodFor: "Long-form answers, troubleshooting, and support deflection.",
    difference:
      "docent explains the controls themselves, linked both ways to the element on screen. It can link a row to a longer guide, so the two work together.",
  },
  {
    name: "Hint overlays",
    examples: [
      { label: "Intro.js hints", href: "https://introjs.com/docs/hints/api" },
      { label: "Driver.js hints", href: "https://driverjs.com/docs/hints" },
      { label: "HelpLayer", href: "https://github.com/Y1-Effy/HelpLayer" },
    ],
    what: "Markers on individual elements. Some show one hint at a time, some show all of them together.",
    goodFor: "A light layer of tips on a simple page.",
    difference:
      "docent adds the index beside the markers, keeps the app usable while help is on, and scopes everything to the open dialog.",
  },
];

const notFor = [
  "A guided first-run flow that walks a new user through setup. Use a tour, then let docent take over for every day after.",
  "Guidance that non-developers publish without a deploy. A product-guide platform is built for that.",
  "Targeting and measuring guidance by user segment. docent keeps no analytics by design.",
];

export default function WhyPage(): ReactElement {
  return (
    <div className="stack why">
      <section className="why-hero" aria-labelledby="why-title">
        <p className="eyebrow">Why docent</p>
        <h1 id="why-title">
          Help people ask for, <em>on any screen.</em>
        </h1>
        <p className="lede">
          Most in-app guidance is built to be shown once, at the start. docent
          is built to be asked for: on the screen someone is stuck on, inside
          the dialog they opened, as often as they need it.
        </p>
      </section>

      <section aria-labelledby="problem-title">
        <h2 id="problem-title">The gap it fills</h2>
        <p className="section-lede">
          Complex apps (admin tools, dashboards, data-heavy products) are full
          of controls whose purpose is not obvious. The usual tools leave a gap
          between "show me around once" and "search the help centre".
        </p>
        <ul className="why-cards">
          {problems.map(({ Icon, title, body }) => (
            <li key={title}>
              <Icon aria-hidden size={22} />
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="principles-title">
        <h2 id="principles-title">What docent does differently</h2>
        <ul className="why-principles">
          {principles.map(({ Icon, title, body }, index) => (
            <li key={title}>
              <span className="why-step" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>
                  <Icon aria-hidden size={18} /> {title}
                </h3>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="section-lede">
          Explore the <a href="/audit">visual UI/UX audit</a> or read how we
          designed the <a href="/docs/ui/design">kit list and nested dialogs</a>
          , including when a clearer button label would help more.
        </p>
      </section>

      <section aria-labelledby="compare-title">
        <h2 id="compare-title">How it compares</h2>
        <p className="section-lede">
          Each kind of tool is good at something. Here is what each one is for,
          and where docent is different. For a cell-by-cell comparison with
          sources, see the{" "}
          <a href="/#comparison-title">comparison on the home page</a>.
        </p>
        <ul className="why-compare">
          {categories.map((category) => (
            <li key={category.name}>
              <div className="why-compare-head">
                <h3>{category.name}</h3>
                <p className="why-examples">
                  {category.examples.map((example, index) => (
                    <span key={example.href}>
                      {index > 0 ? ", " : null}
                      <a href={example.href} rel="noreferrer">
                        {example.label}
                      </a>
                    </span>
                  ))}
                </p>
              </div>
              <dl>
                <div>
                  <dt>What it is</dt>
                  <dd>{category.what}</dd>
                </div>
                <div>
                  <dt>Good for</dt>
                  <dd>{category.goodFor}</dd>
                </div>
                <div className="why-diff">
                  <dt>Where docent differs</dt>
                  <dd>{category.difference}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="notfor-title" className="why-notfor">
        <h2 id="notfor-title">
          <LuEyeOff aria-hidden size={24} /> When to use something else
        </h2>
        <p className="section-lede">
          docent is one kind of help, not all of it. Reach for another tool when
          you need:
        </p>
        <ul>
          {notFor.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="why-together">
          Tours and docent work well together: the tour for day one, docent for
          every day after. Moving from hints?{" "}
          <a href="/docs/migration/introjs">From Intro.js</a> and{" "}
          <a href="/docs/migration/driverjs">From Driver.js</a> map one onto the
          other.{" "}
          <a href="/docs" className="why-link">
            Read the docs <LuArrowRight aria-hidden />
          </a>
        </p>
      </section>

      <Closing />
    </div>
  );
}
