/**
 * Builds the extension and packs it into two files in `release/`: `dist/` into
 * `code-language-beautifier-<version>.zip` for the Chrome Web Store and Microsoft Edge Add-ons,
 * and `dist-firefox/` into `code-language-beautifier-<version>-firefox.zip` for addons.mozilla.org.
 * `SHA256SUMS` lists the checksums of both.
 *
 * @remarks
 * The two hold the same files and differ only in their manifests, see `build.ts`. Packing the
 * same files again gives the same bytes: they are sorted by name and all get the same time. So
 * anyone can build a release from its tag and compare the checksums.
 *
 * @packageDocumentation
 */
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";
import packageJson from "../package.json";

const RELEASE_DIR = "release";
/** The checksums of the packed files, in the format `sha256sum --check` reads. */
const CHECKSUMS = "SHA256SUMS";
/** Each built folder, and how the name of its file ends. */
const PACKAGES = [
  { dir: "dist", suffix: "" },
  { dir: "dist-firefox", suffix: "-firefox" },
];
/** The time of every packed file. Zip files hold local times, so it is the same in each time zone. */
const PACKED_AT = new Date(1980, 0, 1);

/**
 * Packs a folder.
 *
 * @param dir - The folder.
 * @returns The names of its files in the order they are packed, and the zip file.
 */
async function pack(dir: string): Promise<{ names: string[]; zip: Uint8Array }> {
  const names = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).replaceAll(path.sep, "/"))
    .sort();
  const files: Record<string, Uint8Array> = {};
  for (const name of names) files[name] = await Bun.file(path.join(dir, name)).bytes();
  return { names, zip: zipSync(files, { level: 9, mtime: PACKED_AT }) };
}

const build = Bun.spawnSync([process.execPath, "run", "build"], { stdout: "inherit", stderr: "inherit" });
if (!build.success) throw new Error("The build failed, so nothing was packed.");

mkdirSync(RELEASE_DIR, { recursive: true });
let checksums = "";
for (const { dir, suffix } of PACKAGES) {
  const name = `code-language-beautifier-${packageJson.version}${suffix}.zip`;
  const { names, zip } = await pack(dir);
  await Bun.write(path.join(RELEASE_DIR, name), zip);
  checksums += `${new Bun.CryptoHasher("sha256").update(zip).digest("hex")}  ${name}\n`;
  console.log(`${RELEASE_DIR}/${name}: ${names.join(", ")}`);
}
await Bun.write(path.join(RELEASE_DIR, CHECKSUMS), checksums);
console.log(checksums.trimEnd());
