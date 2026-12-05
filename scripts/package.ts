/**
 * Builds the extension and packs `dist/` into `release/code-language-beautifier-<version>.zip`, the
 * file the Chrome Web Store and Microsoft Edge Add-ons take.
 *
 * @packageDocumentation
 */
import { mkdirSync, readdirSync } from "node:fs"
import path from "node:path"
import { zipSync } from "fflate"
import packageJson from "../package.json"

const DIST_DIR = "dist"
const RELEASE_DIR = "release"

const build = Bun.spawnSync([process.execPath, "run", "build"], { stdout: "inherit", stderr: "inherit" })
if (!build.success) throw new Error("The build failed, so nothing was packed.")

const files: Record<string, Uint8Array> = {}
for (const entry of readdirSync(DIST_DIR, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const file = path.join(entry.parentPath, entry.name)
  files[path.relative(DIST_DIR, file).replaceAll(path.sep, "/")] = await Bun.file(file).bytes()
}

mkdirSync(RELEASE_DIR, { recursive: true })
const target = `${RELEASE_DIR}/code-language-beautifier-${packageJson.version}.zip`
await Bun.write(target, zipSync(files, { level: 9 }))
console.log(`${target}: ${Object.keys(files).sort().join(", ")}`)
