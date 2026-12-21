import { extname } from "node:path";
import {
  type ArrowFunctionExpression,
  type AssignmentExpression,
  type Expression,
  type Function as FunctionNode,
  type JSXAttribute,
  type JSXAttributeValue,
  type JSXChild,
  type JSXElement,
  type JSXElementName,
  type JSXOpeningElement,
  type MethodDefinition,
  type ObjectMethodProperty,
  type ObjectProperty,
  type PropertyDefinition,
  parseSync,
  type VariableDeclarator,
  Visitor,
} from "oxc-parser";
import { literalCarriesSecret } from "./draft-redact.js";
import { positionAt } from "./position.js";
import { errorMessage } from "./record.js";

export interface RawCandidate {
  readonly file: string;
  readonly component: string;
  readonly element: string;
  readonly props: Readonly<Record<string, string | number | boolean>>;
  readonly text: string;
  readonly context: string;
  /** Index in the file where ` data-help="…"` is inserted. */
  readonly offset: number;
}

export interface FileCandidates {
  readonly candidates: readonly RawCandidate[];
  readonly warning: string | undefined;
}

const ROLES = new Set([
  "button",
  "link",
  "menuitem",
  "tab",
  "switch",
  "checkbox",
]);

const SUFFIXES = [
  "Button",
  "Link",
  "MenuItem",
  "Tab",
  "Switch",
  "Toggle",
  "Select",
  "Input",
  "Checkbox",
];

const NOISE = new Set(["cancel", "close", "back", "ok", "next", "previous"]);

const CONTEXT_LINES = 20;
const STRING_LIMIT = 80;

type ScriptLang = "js" | "jsx" | "ts" | "tsx";

type NamedFunction = FunctionNode | ArrowFunctionExpression;

export function templateSkipReason(file: string): string | undefined {
  const ext = extname(file).toLowerCase();
  if (
    ext === ".vue" ||
    ext === ".svelte" ||
    ext === ".html" ||
    ext === ".htm" ||
    ext === ".astro"
  ) {
    return "Vue, Svelte, HTML, and Astro templates are not drafted in 1.0.";
  }
  return undefined;
}

export function isScriptFile(file: string): boolean {
  return langOf(file) !== undefined;
}

export function findInSource(file: string, source: string): FileCandidates {
  const lang = langOf(file);
  if (lang === undefined) {
    return { candidates: [], warning: undefined };
  }
  let program: ReturnType<typeof parseSync>["program"];
  try {
    const parsed = parseSync(file, source, {
      lang,
      sourceType: "unambiguous",
    });
    const errors = parsed.errors.filter((error) => error.severity === "Error");
    if (errors.length > 0) {
      return {
        candidates: [],
        warning: errors.map((error) => error.message).join("; "),
      };
    }
    program = parsed.program;
  } catch (error) {
    return { candidates: [], warning: errorMessage(error) };
  }

  const names = new Map<object, string>();
  const stack: string[] = [];
  const candidates: RawCandidate[] = [];

  const push = (node: NamedFunction): void => {
    const own = "id" in node && node.id ? node.id.name : "";
    stack.push(own.length > 0 ? own : (names.get(node) ?? ""));
  };

  const visitor = new Visitor({
    VariableDeclarator(node: VariableDeclarator) {
      remember(names, node.id, node.init);
    },
    AssignmentExpression(node) {
      if (node.operator !== "=") return;
      const name = assignedName(node.left);
      if (name && isNamedFunction(node.right)) names.set(node.right, name);
    },
    MethodDefinition(node: MethodDefinition) {
      const name = keyName(node.key);
      if (name) names.set(node.value, name);
    },
    PropertyDefinition(node: PropertyDefinition) {
      const name = keyName(node.key);
      if (name && node.value && isNamedFunction(node.value)) {
        names.set(node.value, name);
      }
    },
    Property(
      node:
        | ObjectProperty
        | ObjectMethodProperty
        | { type: string; key?: unknown },
    ) {
      if (node.type !== "Property" || !("value" in node) || !("key" in node)) {
        return;
      }
      const name = keyName(node.key as ObjectProperty["key"]);
      const value = node.value as ObjectProperty["value"];
      if (name && isNamedFunction(value)) names.set(value, name);
    },
    FunctionDeclaration(node: FunctionNode) {
      push(node);
    },
    "FunctionDeclaration:exit"() {
      stack.pop();
    },
    FunctionExpression(node: FunctionNode) {
      push(node);
    },
    "FunctionExpression:exit"() {
      stack.pop();
    },
    ArrowFunctionExpression(node: ArrowFunctionExpression) {
      push(node);
    },
    "ArrowFunctionExpression:exit"() {
      stack.pop();
    },
    JSXElement(node: JSXElement) {
      const candidate = readCandidate(file, source, node, currentName(stack));
      if (candidate) candidates.push(candidate);
    },
  });
  visitor.visit(program);
  return { candidates, warning: undefined };
}

function readCandidate(
  file: string,
  source: string,
  node: JSXElement,
  component: string,
): RawCandidate | undefined {
  const opening = node.openingElement;
  const element = elementName(opening.name);
  if (element === undefined) return undefined;
  if (isPagination(element)) return undefined;
  const { props, present, literal } = readProps(opening);
  if (present.has("data-help") || present.has("data-help-ignore")) {
    return undefined;
  }
  if (!isInteractive(element, present, literal)) return undefined;
  const text = directText(node.children);
  const aria = literal("aria-label");
  const ariaLabel = typeof aria === "string" ? aria : undefined;
  if (isNoise(text, ariaLabel)) return undefined;
  return {
    file,
    component,
    element,
    props,
    text,
    context: contextWindow(source, opening.start),
    offset: opening.name.end,
  };
}

function isPagination(name: string): boolean {
  return name.toLowerCase().includes("pagination");
}

function isInteractive(
  name: string,
  present: ReadonlySet<string>,
  literal: (name: string) => string | number | boolean | undefined,
): boolean {
  if (
    name === "button" ||
    name === "select" ||
    name === "textarea" ||
    name === "summary"
  ) {
    return true;
  }
  if (name === "a") return present.has("href");
  if (name === "input") {
    const type = literal("type");
    return !(typeof type === "string" && type.toLowerCase() === "hidden");
  }
  const role = literal("role");
  if (typeof role === "string" && ROLES.has(role.toLowerCase())) return true;
  if (!/^[A-Z]/.test(name)) return false;
  return SUFFIXES.some((suffix) => name.endsWith(suffix));
}

function isNoise(text: string, ariaLabel: string | undefined): boolean {
  if (NOISE.has(text.toLowerCase())) return true;
  if (ariaLabel !== undefined && NOISE.has(ariaLabel.trim().toLowerCase())) {
    return true;
  }
  return false;
}

function readProps(opening: JSXOpeningElement): {
  props: Record<string, string | number | boolean>;
  present: Set<string>;
  literal: (name: string) => string | number | boolean | undefined;
} {
  const props: Record<string, string | number | boolean> = {};
  const present = new Set<string>();
  const literals = new Map<string, string | number | boolean>();
  for (const attr of opening.attributes) {
    if (attr.type !== "JSXAttribute" || attr.name.type !== "JSXIdentifier") {
      continue;
    }
    const name = attr.name.name;
    present.add(name);
    const value = literalAttribute(attr);
    if (value !== undefined) {
      literals.set(name, value);
      props[name] = value;
    }
  }
  return {
    props,
    present,
    literal: (name) => literals.get(name),
  };
}

function literalAttribute(
  attr: JSXAttribute,
): string | number | boolean | undefined {
  return literalValue(attr.value);
}

function literalValue(
  value: JSXAttributeValue | null,
): string | number | boolean | undefined {
  if (value === null) return true;
  if (value.type === "Literal") return primitive(value.value);
  if (value.type !== "JSXExpressionContainer") return undefined;
  const expression = value.expression;
  if (expression.type === "Literal") return primitive(expression.value);
  if (
    expression.type === "TemplateLiteral" &&
    expression.expressions.length === 0
  ) {
    return expression.quasis
      .map((part) => part.value.cooked ?? part.value.raw)
      .join("");
  }
  return undefined;
}

function primitive(value: unknown): string | number | boolean | undefined {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  return undefined;
}

function directText(children: readonly JSXChild[]): string {
  const parts: string[] = [];
  for (const child of children) {
    if (child.type !== "JSXText") continue;
    const text = child.value.replace(/\s+/g, " ").trim();
    if (text.length > 0) parts.push(text);
  }
  return parts.join(" ");
}

function contextWindow(source: string, offset: number): string {
  const lines = source.split("\n");
  const index = positionAt(source, offset).line - 1;
  const start = Math.max(0, Math.min(index, lines.length) - 9);
  const end = Math.min(lines.length, start + CONTEXT_LINES);
  const balancedStart = Math.max(0, end - CONTEXT_LINES);
  return truncateLongStrings(lines.slice(balancedStart, end).join("\n"));
}

function truncateLongStrings(text: string): string {
  return text.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)/g,
    (literal) => {
      if (literalCarriesSecret(literal)) return literal;
      const quote = literal[0] ?? '"';
      const body = literal.slice(1, -1);
      if (body.length <= STRING_LIMIT) return literal;
      return `${quote}${body.slice(0, STRING_LIMIT)}…${quote}`;
    },
  );
}

function elementName(name: JSXElementName): string | undefined {
  if (name.type === "JSXIdentifier") return name.name;
  if (name.type === "JSXMemberExpression") return name.property.name;
  return name.name.name;
}

function currentName(stack: readonly string[]): string {
  for (let index = stack.length - 1; index >= 0; index -= 1) {
    const name = stack[index];
    if (name) return name;
  }
  return "";
}

function remember(
  names: Map<object, string>,
  id: VariableDeclarator["id"],
  init: Expression | null,
): void {
  if (id.type !== "Identifier" || !init || !isNamedFunction(init)) return;
  names.set(init, id.name);
}

function assignedName(left: AssignmentExpression["left"]): string | undefined {
  if (left.type === "Identifier") return left.name;
  if (
    left.type === "MemberExpression" &&
    !left.computed &&
    left.property.type === "Identifier"
  ) {
    return left.property.name;
  }
  return undefined;
}

function keyName(key: MethodDefinition["key"]): string | undefined {
  if (key.type === "Identifier") return key.name;
  if (key.type === "Literal" && typeof key.value === "string") return key.value;
  return undefined;
}

function isNamedFunction(value: object): value is NamedFunction {
  if (!("type" in value)) return false;
  const type = value.type;
  return (
    type === "FunctionExpression" ||
    type === "ArrowFunctionExpression" ||
    type === "FunctionDeclaration"
  );
}

function langOf(file: string): ScriptLang | undefined {
  const ext = extname(file).toLowerCase();
  if (ext === ".tsx") return "tsx";
  if (ext === ".jsx") return "jsx";
  if (ext === ".ts" || ext === ".mts" || ext === ".cts") return "ts";
  if (ext === ".js" || ext === ".mjs" || ext === ".cjs") return "js";
  return undefined;
}
