/**
 * Builds the loadable extension into `dist/`.
 *
 * @remarks
 * `src/main.ts` is bundled into one content script and `manifest.json` is written with the
 * version from `package.json`. The stylesheets are joined in order but otherwise left as
 * written: Bun's CSS bundler would rewrite modern CSS such as `light-dark()` for old
 * browsers, which the extension does not support anyway. Run with `--watch` to rebuild
 * on every change in `src/`.
 *
 * @packageDocumentation
 */
import { cpSync, existsSync, mkdirSync, rmSync, watch } from "node:fs"
import packageJson from "../package.json"
import manifest from "../src/manifest.json"

const OUT_DIR = "dist"
const SCRIPT_ENTRY = "src/main.ts"
/** Joined in this order into `viewer.css`. */
const STYLE_FILES = ["tokens", "base", "controls", "toolbar", "banner", "tree", "status-bar"].map(
  (name) => `src/styles/${name}.css`,
)
const ICON_DIR = "src/icons"
const REBUILD_DELAY_MS = 50

/**
 * Builds everything once.
 *
 * @returns Whether the build succeeded.
 */
async function build(): Promise<boolean> {
  const started = performance.now()
  rmSync(OUT_DIR, { recursive: true, force: true })
  mkdirSync(OUT_DIR)
  try {
    await Bun.build({
      entrypoints: [SCRIPT_ENTRY],
      outdir: OUT_DIR,
      naming: "content.js",
      format: "iife",
      target: "browser",
    })
  } catch (error) {
    console.error(error)
    return false
  }
  const styles = await Promise.all(STYLE_FILES.map((file) => Bun.file(file).text()))
  await Bun.write(`${OUT_DIR}/viewer.css`, styles.join("\n"))
  await Bun.write(`${OUT_DIR}/manifest.json`, JSON.stringify({ ...manifest, version: packageJson.version }, null, 2))
  if (existsSync(ICON_DIR)) cpSync(ICON_DIR, `${OUT_DIR}/icons`, { recursive: true })
  console.log(`Built ${OUT_DIR}/ in ${Math.round(performance.now() - started)} ms`)
  return true
}

/** Rebuilds shortly after the last change in `src/`, so a burst of saves causes one build. */
function watchSources(): void {
  let timer: Timer | undefined
  watch("src", { recursive: true }, () => {
    clearTimeout(timer)
    timer = setTimeout(() => void build(), REBUILD_DELAY_MS)
  })
  console.log("Watching src/ for changes")
}

const succeeded = await build()
if (process.argv.includes("--watch")) watchSources()
else if (!succeeded) process.exit(1)
