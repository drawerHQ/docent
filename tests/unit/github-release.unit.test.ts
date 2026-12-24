import { describe, expect, it } from "vitest";
import {
  changelogEntries,
  readPackages,
  releaseNotes,
} from "../../scripts/github-release.mjs";

const core = `# @drawerhq/docent-core

## 1.1.0

### Minor Changes

- 3d92172: Shared change.

  With a second paragraph.

### Patch Changes

- abcdef1: Core only.

## 1.0.0

### Major Changes

- 1234567: Old change.
`;

const react = `# @drawerhq/docent-react

## 1.1.0

### Minor Changes

- 3d92172: Shared change.

  With a second paragraph.

### Patch Changes

- Updated dependencies [3d92172]
  - @drawerhq/docent-core@1.1.0
`;

describe("github release notes", () => {
  it("reads one version's entries, without hashes or dependency bumps", () => {
    expect(changelogEntries(core, "1.1.0")).toEqual([
      {
        level: "Minor Changes",
        text: "Shared change.\n\n  With a second paragraph.",
      },
      { level: "Patch Changes", text: "Core only." },
    ]);
    expect(changelogEntries(react, "1.1.0")).toHaveLength(1);
    expect(changelogEntries(core, "2.0.0")).toEqual([]);
  });

  it("lists a shared change once and names the packages of the others", () => {
    const notes = releaseNotes(
      [
        { name: "@drawerhq/docent-core", changelog: core },
        { name: "@drawerhq/docent-react", changelog: react },
      ],
      "1.1.0",
    );
    expect(notes.match(/Shared change\./g)).toHaveLength(1);
    expect(notes).toContain("- Shared change.");
    expect(notes).toContain("- **core:** Core only.");
    expect(notes).not.toContain("Old change");
    expect(notes).not.toContain("Updated dependencies");
    expect(notes).toContain(
      "https://www.npmjs.com/package/@drawerhq/docent-react/v/1.1.0",
    );
  });

  it("finds the eight packages at one version", () => {
    const { packages, version } = readPackages(process.cwd());
    expect(packages).toHaveLength(8);
    expect(version).toMatch(/^\d+\.\d+\.\d+/);
  });
});
