import {
  type AssignmentExpression,
  type CallExpression,
  type Expression,
  type JSXAttribute,
  type JSXAttributeValue,
  type JSXElementName,
  type JSXOpeningElement,
  type MemberExpression,
  parseSync,
  Visitor,
} from "oxc-parser";
import { positionAt } from "./position.js";
import { errorMessage } from "./record.js";
import {
  emptyAcc,
  freezeScan,
  type ProjectScan,
  type ScanAcc,
  type SourceLocation,
} from "./scan-types.js";

export type ScriptLang = "js" | "jsx" | "ts" | "tsx";

export function scanJs(
  file: string,
  source: string,
  full: string,
  base: number,
  lang: ScriptLang,
): ProjectScan {
  const acc = emptyAcc(file, full, base);
  let program: ReturnType<typeof parseSync>["program"];
  try {
    const parsed = parseSync(file, source, {
      lang,
      sourceType: "unambiguous",
    });
    const errors = parsed.errors.filter((error) => error.severity === "Error");
    if (errors.length > 0) {
      acc.warnings.push({
        file,
        message: errors.map((error) => error.message).join("; "),
      });
      return freezeScan(acc);
    }
    program = parsed.program;
  } catch (error) {
    acc.warnings.push({ file, message: errorMessage(error) });
    return freezeScan(acc);
  }

  const visitor = new Visitor({
    JSXOpeningElement(node) {
      visitJsx(node, acc);
    },
    CallExpression(node) {
      visitCall(node, acc);
    },
    AssignmentExpression(node) {
      visitAssignment(node, acc);
    },
  });
  visitor.visit(program);
  return freezeScan(acc);
}

function visitJsx(node: JSXOpeningElement, acc: ScanAcc): void {
  const name = elementName(node.name);
  const props: Record<string, string> = {};
  let help = false;
  let ignore = false;
  for (const attr of node.attributes) {
    if (attr.type !== "JSXAttribute" || attr.name.type !== "JSXIdentifier") {
      continue;
    }
    const attrName = attr.name.name;
    if (attrName === "data-help") {
      help = true;
      recordHelp(attr, acc);
    } else if (attrName === "data-help-ignore") {
      ignore = true;
      recordIgnore(attr, acc);
    } else {
      const literal = attributeLiteral(attr.value);
      if (literal !== undefined) props[attrName] = literal;
    }
  }
  if (name === undefined) return;
  acc.elements.push({
    name,
    props,
    help,
    ignore,
    ...locate(acc, node.start),
  });
}

function recordHelp(attr: JSXAttribute, acc: ScanAcc): void {
  const literal = attributeLiteral(attr.value);
  const at = locate(acc, attr.start);
  if (literal === undefined) {
    acc.dynamicRefs.push(at);
    return;
  }
  acc.staticRefs.push({ id: literal, ...at });
}

function recordIgnore(attr: JSXAttribute, acc: ScanAcc): void {
  const literal = attributeLiteral(attr.value);
  const at = locate(acc, attr.start);
  if (literal === undefined || literal === "") {
    acc.ignores.push(at);
    return;
  }
  acc.ignores.push({ ...at, id: literal });
}

function visitCall(node: CallExpression, acc: ScanAcc): void {
  const callee = node.callee;
  if (callee.type !== "MemberExpression" || callee.computed) return;
  if (callee.property.type !== "Identifier") return;
  if (callee.property.name !== "setAttribute") return;
  const nameArg = node.arguments[0];
  const valueArg = node.arguments[1];
  if (!nameArg || nameArg.type === "SpreadElement") return;
  if (!valueArg || valueArg.type === "SpreadElement") return;
  if (staticText(nameArg) !== "data-help") return;
  pushValue(valueArg, node.start, acc);
}

function visitAssignment(node: AssignmentExpression, acc: ScanAcc): void {
  if (node.operator !== "=") return;
  const help = memberName(node.left);
  if (!help) return;
  if (help.name !== "help") return;
  const dataset = memberName(help.object);
  if (!dataset) return;
  if (dataset.name !== "dataset") return;
  pushValue(node.right, node.start, acc);
}

function pushValue(value: Expression, offset: number, acc: ScanAcc): void {
  const literal = staticText(value);
  const at = locate(acc, offset);
  if (literal === undefined) {
    acc.dynamicRefs.push(at);
    return;
  }
  acc.staticRefs.push({ id: literal, ...at });
}

function attributeLiteral(value: JSXAttributeValue | null): string | undefined {
  if (value === null) return undefined;
  if (value.type === "Literal" && typeof value.value === "string") {
    return value.value;
  }
  if (value.type !== "JSXExpressionContainer") return undefined;
  if (value.expression.type === "JSXEmptyExpression") return undefined;
  return staticText(value.expression);
}

function staticText(expr: Expression): string | undefined {
  if (expr.type === "Literal" && typeof expr.value === "string") {
    return expr.value;
  }
  if (expr.type === "TemplateLiteral" && expr.expressions.length === 0) {
    return expr.quasis
      .map((part) => part.value.cooked ?? part.value.raw)
      .join("");
  }
  if (expr.type === "ParenthesizedExpression")
    return staticText(expr.expression);
  return undefined;
}

function memberName(
  value: Expression | AssignmentExpression["left"],
): { object: Expression; name: string } | undefined {
  if (value.type !== "MemberExpression") return undefined;
  return readMember(value);
}

function readMember(
  value: MemberExpression,
): { object: Expression; name: string } | undefined {
  if (value.computed) {
    if (
      value.property.type === "Literal" &&
      typeof value.property.value === "string"
    ) {
      return { object: value.object, name: value.property.value };
    }
    return undefined;
  }
  return { object: value.object, name: value.property.name };
}

function elementName(name: JSXElementName): string | undefined {
  if (name.type === "JSXIdentifier") return name.name;
  if (name.type === "JSXMemberExpression") return name.property.name;
  return name.name.name;
}

function locate(acc: ScanAcc, offset: number): SourceLocation {
  const pos = positionAt(acc.full, acc.base + offset);
  return { file: acc.file, line: pos.line, column: pos.column };
}
