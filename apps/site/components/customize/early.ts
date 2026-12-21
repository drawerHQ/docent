/** localStorage keys the Customize drawer writes. */
export const CHOICES_KEY = "docent-customize";
export const CSS_KEY = "docent-customize-css";

/** Where the one shared stylesheet lives, so it outlives any header. */
const SHEET_GLOBAL = "__docentCustomizeSheet";

/**
 * Runs inline at the top of <body>, before the first paint: it adopts the
 * saved Customize CSS so a page load never shows the default colours
 * first. The root layout renders it; the build hashes it for the CSP.
 */
export const earlyScript = `(()=>{try{var s=new CSSStyleSheet();s.replaceSync(localStorage.getItem(${JSON.stringify(CSS_KEY)})||"");window[${JSON.stringify(SHEET_GLOBAL)}]=s;document.adoptedStyleSheets=[...document.adoptedStyleSheets,s]}catch(e){}})()`;

/** The shared sheet: the one the early script made, or a new one. */
export function sharedSheet(): CSSStyleSheet {
  const holder = window as unknown as Record<string, CSSStyleSheet | undefined>;
  let sheet = holder[SHEET_GLOBAL];
  if (!sheet) {
    sheet = new CSSStyleSheet();
    holder[SHEET_GLOBAL] = sheet;
  }
  if (!document.adoptedStyleSheets.includes(sheet)) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  return sheet;
}
