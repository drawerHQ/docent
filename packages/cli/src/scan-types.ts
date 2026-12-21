export interface SourceLocation {
  readonly file: string;
  readonly line: number;
  readonly column: number;
}

interface StaticReference extends SourceLocation {
  readonly id: string;
}

export interface IgnoreSite extends SourceLocation {
  readonly id?: string;
}

export interface JsxSite extends SourceLocation {
  readonly name: string;
  readonly props: Readonly<Record<string, string>>;
  readonly help: boolean;
  readonly ignore: boolean;
}

interface ParseWarning {
  readonly file: string;
  readonly message: string;
}

export interface ProjectScan {
  readonly staticRefs: readonly StaticReference[];
  readonly dynamicRefs: readonly SourceLocation[];
  readonly ignores: readonly IgnoreSite[];
  readonly elements: readonly JsxSite[];
  readonly warnings: readonly ParseWarning[];
}

export interface ScanAcc {
  file: string;
  full: string;
  base: number;
  staticRefs: StaticReference[];
  dynamicRefs: SourceLocation[];
  ignores: IgnoreSite[];
  elements: JsxSite[];
  warnings: ParseWarning[];
}

export function emptyAcc(file: string, full: string, base: number): ScanAcc {
  return {
    file,
    full,
    base,
    staticRefs: [],
    dynamicRefs: [],
    ignores: [],
    elements: [],
    warnings: [],
  };
}

export function freezeScan(acc: ScanAcc): ProjectScan {
  return {
    staticRefs: acc.staticRefs,
    dynamicRefs: acc.dynamicRefs,
    ignores: acc.ignores,
    elements: acc.elements,
    warnings: acc.warnings,
  };
}

export function mergeScan(into: ScanAcc, from: ProjectScan): void {
  into.staticRefs.push(...from.staticRefs);
  into.dynamicRefs.push(...from.dynamicRefs);
  into.ignores.push(...from.ignores);
  into.elements.push(...from.elements);
  into.warnings.push(...from.warnings);
}
