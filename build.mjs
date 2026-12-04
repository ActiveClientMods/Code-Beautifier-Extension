// Builds the loadable extension into dist/: src/main.ts is bundled into one
// content script, manifest.json and viewer.css are copied next to it.
import { context } from "esbuild"
import { cpSync, mkdirSync, rmSync, watch as watchFiles } from "node:fs"

const watch = process.argv.includes("--watch")
const staticFiles = ["manifest.json", "viewer.css"]
const copyStatic = (file) => cpSync(`src/${file}`, `dist/${file}`)

rmSync("dist", { recursive: true, force: true })
mkdirSync("dist")
staticFiles.forEach(copyStatic)

const ctx = await context({
  entryPoints: ["src/main.ts"],
  outfile: "dist/content.js",
  bundle: true,
  format: "iife",
  target: "chrome120",
  charset: "utf8",
  legalComments: "none",
  logLevel: "info",
})

if (watch) {
  await ctx.watch()
  // esbuild only watches the script bundle, so static files are watched here.
  watchFiles("src", (_event, file) => {
    if (staticFiles.includes(file)) copyStatic(file)
  })
} else {
  await ctx.rebuild()
  await ctx.dispose()
}
