/**
 * Prepares a release: sets the version in `package.json` and the manifest, and starts the notes
 * in `docs/releases/<version>.md` with the pull requests merged since the last release.
 *
 * @remarks
 * It only writes these files. Merging them into `main` makes GitHub build and publish the
 * release, see `.github/workflows/ci.yml`. Notes that exist are kept. Run it on an up-to-date
 * `main` with `bun run release 1.7.0`.
 *
 * @packageDocumentation
 */
import { existsSync, mkdirSync } from "node:fs";
import packageJson from "../package.json";

const REPOSITORY = "https://github.com/ActiveClientMods/Code-Beautifier-Extension";
const NOTES_DIR = "docs/releases";
/** The files that hold the version. */
const VERSIONED = ["package.json", "src/manifest.json"];
/** The first line of a merge commit, with the number of its pull request. */
const MERGE = /^Merge pull request #(\d+) /;

/**
 * Runs git.
 *
 * @param args - Its arguments.
 * @returns The lines it prints.
 * @throws When git fails.
 */
function git(...args: string[]): string[] {
  const { success, stdout, stderr } = Bun.spawnSync(["git", ...args]);
  if (!success) throw new Error(`git ${args.join(" ")} failed: ${stderr.toString()}`);
  return stdout.toString().split("\n").filter(Boolean);
}

/**
 * Lists the pull requests merged since a tag, each with its commits, oldest first.
 *
 * @param tag - The tag.
 * @returns The list in Markdown.
 */
function changesSince(tag: string): string {
  const merges = git("rev-list", "--first-parent", "--merges", "--reverse", `${tag}..HEAD`);
  return merges
    .map((merge) => {
      const [subject = "", title = subject] = git("show", "--no-patch", "--format=%s%n%b", merge);
      const number = MERGE.exec(subject)?.[1];
      const commits = git("log", "--reverse", "--no-merges", "--format=- `%h` %s", `${merge}^1..${merge}^2`);
      return [`**${title}**${number ? ` (#${number})` : ""}`, ...commits].join("\n");
    })
    .join("\n\n");
}

/**
 * Writes the notes to fill in.
 *
 * @param version - The new version.
 * @param previous - The last released version.
 * @returns The notes in Markdown.
 */
function notes(version: string, previous: string): string {
  const install = `${REPOSITORY}/blob/main/docs/install.md`;
  return `Code Language Beautifier ${version} TODO

## New

- **TODO**

## Fixes

- **TODO**

## Notes

- After updating, reload the extension on \`edge://extensions\` or \`chrome://extensions\`.

Load the contents of \`code-language-beautifier-${version}.zip\` as an unpacked extension in Edge or Chrome, or of \`code-language-beautifier-${version}-firefox.zip\` as a temporary add-on in Firefox (see [Install](${install})).

## All changes since ${previous}

${changesSince(`v${previous}`)}

**Full diff:** ${REPOSITORY}/compare/v${previous}...v${version}
`;
}

const version = process.argv[2] ?? "";
const previous = packageJson.version;
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error("Name the new version, such as: bun run release 1.7.0");
if (Bun.semver.order(version, previous) <= 0) throw new Error(`${version} is not newer than ${previous}.`);

const notesFile = `${NOTES_DIR}/${version}.md`;
if (!existsSync(notesFile)) {
  mkdirSync(NOTES_DIR, { recursive: true });
  await Bun.write(notesFile, notes(version, previous));
}
for (const file of VERSIONED) {
  const text = await Bun.file(file).text();
  await Bun.write(file, text.replace(`"version": "${previous}"`, `"version": "${version}"`));
}
console.log(
  `Set the version to ${version}. Fill in ${notesFile}, then open a pull request named "Release ${version}".`,
);
