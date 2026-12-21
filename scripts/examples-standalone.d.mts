export interface Catalogs {
  readonly defaultCatalog: Readonly<Record<string, string>>;
  readonly named: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export interface RewriteContext {
  readonly versions: ReadonlyMap<string, string>;
  readonly catalogs: Catalogs;
  readonly version: string | undefined;
}

export function parseCatalogs(source: string): Catalogs;

export function rewriteManifest(
  manifest: Record<string, unknown>,
  context: RewriteContext,
): Record<string, unknown>;

export function copyExample(
  from: string,
  to: string,
  context: RewriteContext,
): Promise<void>;
