import {
  HelpButton,
  HelpOverlay,
  HelpPanel,
  HelpProvider,
} from "@drawerhq/docent-react";
import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";
import "@drawerhq/docent-theme/theme.css";
import {
  createRemoteHelp,
  fixtureArticles,
  fixtureHelp,
  initialState,
  remoteArticle,
  withFixtureUi,
} from "./fixture-help";
import "./react-ui.css";

export function ReactHelpShell({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  useEffect(() => {
    const read = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const remote = useMemo(() => createRemoteHelp(), []);
  const onRemote = pathname === "/remote";
  const navigate = (href: string) => {
    const next = withFixtureUi(href);
    window.history.pushState(null, "", next);
    setPathname(new URL(next, window.location.href).pathname);
    window.dispatchEvent(new Event("docent-fixture-navigate"));
  };
  return (
    <HelpProvider
      content={onRemote ? remote : fixtureHelp}
      articles={
        onRemote ? [...fixtureArticles, remoteArticle] : fixtureArticles
      }
      adapter={{ pathname, navigate }}
      initial={initialState()}
    >
      {children}
      <HelpButton>Help</HelpButton>
      <HelpPanel className="docent-fixture-panel" />
      <HelpOverlay />
    </HelpProvider>
  );
}
