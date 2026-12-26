export {
  articlesForRoute,
  articleText,
  entryText,
  groupArticles,
  routeMatches,
  type SearchResult,
  searchHelp,
} from "./articles.js";
export {
  addDescribedBy,
  addDescribedByToken,
  describedByTokens,
  removeDescribedBy,
  removeDescribedByToken,
} from "./describedby.js";
export { type DiagnoseOptions, diagnose } from "./diagnose.js";
export {
  type RegisteredControl,
  registerControl,
  type ScanOptions,
  scanControls,
} from "./discovery.js";
export { type DocentGuard, installGuard } from "./guard.js";
export {
  createHostManager,
  type Host,
  type HostManager,
  pinDocentGroup,
} from "./host.js";
export {
  createMessages,
  defaultMessages,
  type MessageKey,
  type Messages,
  textDirection,
} from "./i18n.js";
export { createShellMessages } from "./i18n-shell.js";
export { deprecationIssues, resolveEntry, staleEntries } from "./lifecycle.js";
export {
  type Block,
  blocksFromHelp,
  type Inline,
  parseInline,
  parseMarkdown,
  plainText,
  safeHref,
} from "./markdown.js";
export {
  createWatcher,
  type Watcher,
  type WatcherOptions,
} from "./observer.js";
export {
  type OrderOptions,
  orderControls,
} from "./order.js";
export { placeBadges, toHostSpace } from "./positioning.js";
export {
  createLocalProvider,
  createRemoteProvider,
  type HelpCache,
  type HelpContentProvider,
  type HelpProviderStatus,
  type RemoteHelpProvider,
} from "./providers.js";
export {
  defineHelp,
  type HelpRegistry,
  HelpValidationError,
  parseHelpJSON,
  validateHelp,
} from "./registry.js";
export { scrollClearOf } from "./reveal.js";
export { createScopeTracker, type ScopeTracker } from "./scope.js";
export { placeScopeIndex } from "./scope-index-place.js";
export { createHelpStore, type HelpState, type HelpStore } from "./store.js";
export type {
  BadgePlacement,
  ControlInstance,
  ControlTopic,
  DiagnoseResult,
  HelpArticle,
  HelpBlock,
  HelpEntry,
  HelpEntryInput,
  HelpIssue,
  HelpScope,
  IndexRow,
  InstanceState,
  Rect,
  ScanResult,
  ScopeState,
  WatchSnapshot,
} from "./types.js";
