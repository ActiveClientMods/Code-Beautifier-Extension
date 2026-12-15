/**
 * Builds the extension and packs it into two files in `release/`: `dist/` into
 * `code-language-beautifier-<version>.zip` for the Chrome Web Store and Microsoft Edge Add-ons,
 * and `dist-firefox/` into `code-language-beautifier-<version>-firefox.zip` for addons.mozilla.org.
 *
 * @remarks
 * The two hold the same files and differ only in their manifests, see `build.ts`.
 *
 * @packageDocumentation
 */
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";
import packageJson from "../package.json";

const RELEASE_DIR = "release";
/** Each built folder, and how the name of its file ends. */
const PACKAGES = [
  { dir: "dist", suffix: "" },
  { dir: "dist-firefox", suffix: "-firefox" },
];

const build = Bun.spawnSync([process.execPath, "run", "build"], { stdout: "inherit", stderr: "inherit" });
if (!build.success) throw new Error("The build failed, so nothing was packed.");

mkdirSync(RELEASE_DIR, { recursive: true });
for (const { dir, suffix } of PACKAGES) {
  const files: Record<string, Uint8Array> = {};
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    files[path.relative(dir, file).replaceAll(path.sep, "/")] = await Bun.file(file).bytes();
  }
  const target = `${RELEASE_DIR}/code-language-beautifier-${packageJson.version}${suffix}.zip`;
  await Bun.write(target, zipSync(files, { level: 9 }));
  console.log(`${target}: ${Object.keys(files).sort().join(", ")}`);
}
