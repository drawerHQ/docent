import type { DocentConfig } from "./config.js";

/** True when `file` matches include and does not match exclude. */
export function pathIncluded(file: string, config: DocentConfig): boolean {
  const normalized = file.replaceAll("\\", "/");
  const included = config.include.some((pattern) =>
    matchGlob(normalized, pattern),
  );
  if (!included) return false;
  return !config.exclude.some((pattern) => matchGlob(normalized, pattern));
}

function matchGlob(file: string, pattern: string): boolean {
  return globToRegExp(pattern).test(file.replaceAll("\\", "/"));
}

function globToRegExp(pattern: string): RegExp {
  const segments = pattern.replaceAll("\\", "/").split("/");
  let source = "^";
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index] ?? "";
    const last = index === segments.length - 1;
    if (segment === "**") {
      source += last ? ".*" : "(?:[^/]+/)*";
      continue;
    }
    source += segmentToRegExp(segment);
    if (!last) source += "/";
  }
  source += "$";
  return new RegExp(source);
}

function segmentToRegExp(segment: string): string {
  let source = "";
  for (let index = 0; index < segment.length; index += 1) {
    const char = segment[index] ?? "";
    if (char === "*") {
      source += "[^/]*";
      continue;
    }
    if (char === "?") {
      source += "[^/]";
      continue;
    }
    if (char === "{") {
      const end = segment.indexOf("}", index);
      if (end < 0) {
        source += "\\{";
        continue;
      }
      const parts = segment.slice(index + 1, end).split(",");
      source += `(?:${parts.map((part) => escapeRegExp(part)).join("|")})`;
      index = end;
      continue;
    }
    source += escapeRegExp(char);
  }
  return source;
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[\\^$+?.()|[\]{}]/g, "\\$&");
}
