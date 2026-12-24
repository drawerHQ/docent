export interface ChangelogEntry {
  readonly level: string;
  readonly text: string;
}

export interface ReleasePackage {
  readonly name: string;
  readonly changelog: string;
}

export function changelogEntries(
  text: string,
  version: string,
): ChangelogEntry[];

export function releaseNotes(
  packages: readonly ReleasePackage[],
  version: string,
): string;

export function readPackages(root: string): {
  packages: (ReleasePackage & { version: string; private: boolean })[];
  version: string;
};
