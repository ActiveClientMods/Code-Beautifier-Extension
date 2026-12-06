/**
 * Builds the extension and packs `dist/` into two zips in `release/`:
 * `code-language-beautifier-<version>.zip` for the Chrome Web Store and Microsoft Edge Add-ons,
 * and `code-language-beautifier-<version>-firefox.zip` for addons.mozilla.org.
 *
 * @remarks
 * Both hold the same files. Only the manifest differs: each keeps just the keys its browser
 * reads, so neither warns about the other's. `dist/` itself has both, so it loads in either.
 *
 * @packageDocumentation
 */
import { mkdirSync, readdirSync } from "node:fs"
import path from "node:path"
import { zipSync } from "fflate"
import packageJson from "../package.json"

const DIST_DIR = "dist"
const RELEASE_DIR = "release"
/** The keys of the manifest only one kind of browser reads, by the zip they are left out of. */
const OTHER_BROWSERS_KEYS = { chromium: "browser_specific_settings", firefox: "minimum_chrome_version" }

const build = Bun.spawnSync([process.execPath, "run", "build"], { stdout: "inherit", stderr: "inherit" })
if (!build.success) throw new Error("The build failed, so nothing was packed.")

const files: Record<string, Uint8Array> = {}
for (const entry of readdirSync(DIST_DIR, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const file = path.join(entry.parentPath, entry.name)
  files[path.relative(DIST_DIR, file).replaceAll(path.sep, "/")] = await Bun.file(file).bytes()
}
const manifest = JSON.parse(await Bun.file(`${DIST_DIR}/manifest.json`).text()) as Record<string, unknown>

mkdirSync(RELEASE_DIR, { recursive: true })
for (const [browser, key] of Object.entries(OTHER_BROWSERS_KEYS)) {
  const own = Object.fromEntries(Object.entries(manifest).filter(([name]) => name !== key))
  const suffix = browser === "firefox" ? "-firefox" : ""
  const target = `${RELEASE_DIR}/code-language-beautifier-${packageJson.version}${suffix}.zip`
  const zipped = { ...files, "manifest.json": new TextEncoder().encode(JSON.stringify(own, null, 2)) }
  await Bun.write(target, zipSync(zipped, { level: 9 }))
  console.log(`${target}: ${Object.keys(zipped).sort().join(", ")}`)
}
