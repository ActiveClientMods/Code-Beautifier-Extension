/**
 * Builds the loadable extension into `dist/`.
 *
 * @remarks
 * `src/content/content.ts` is bundled into the content script, `src/background/background.ts` into the background
 * script, `src/options/options.ts` into the settings page and `src/workspace/workspace.ts` into
 * the workspace, and `manifest.json` is written with the version from `package.json`. The
 * description in the browser's list of extensions comes from `_locales/`. The stylesheets
 * are joined in order but otherwise left as written: Bun's CSS bundler would rewrite modern
 * CSS such as `light-dark()` for old browsers, which the extension does not support anyway.
 * Run with `--watch` to rebuild on every change in `src/` and `messages/`.
 *
 * @packageDocumentation
 */
import { cpSync, existsSync, mkdirSync, rmSync, watch } from "node:fs";
import packageJson from "../package.json";
import manifest from "../src/manifest.json";

const OUT_DIR = "dist";
/** The name and description of the extension in each language, as the browser reads them. */
const LOCALES_DIR = "src/_locales";
/** The scripts, each bundled into one file. */
const SCRIPTS = [
  { entry: "src/content/content.ts", name: "content.js" },
  { entry: "src/background/background.ts", name: "background.js" },
  { entry: "src/options/options.ts", name: "options.js" },
  { entry: "src/workspace/workspace.ts", name: "workspace.js" },
];
/**
 * The stylesheets of each page, joined in this order. The settings page shares the tokens and
 * controls, the workspace everything the view has.
 */
const STYLES = {
  "viewer.css": ["tokens", "base", "controls", "toolbar", "banner", "tree", "status-bar"],
  "options.css": ["tokens", "base", "controls", "options"],
  "workspace.css": ["tokens", "base", "controls", "toolbar", "banner", "tree", "status-bar", "workspace", "compare"],
};
/** The pages of the extension, copied as they are. */
const PAGES = ["src/options/options.html", "src/workspace/workspace.html"];
const ICON_DIR = "src/icons";
const REBUILD_DELAY_MS = 50;

/**
 * Builds everything once.
 *
 * @returns Whether the build succeeded.
 */
async function build(): Promise<boolean> {
  const started = performance.now();
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR);
  try {
    for (const { entry, name } of SCRIPTS) {
      await Bun.build({ entrypoints: [entry], outdir: OUT_DIR, naming: name, format: "iife", target: "browser" });
    }
  } catch (error) {
    console.error(error);
    return false;
  }
  for (const [name, files] of Object.entries(STYLES)) {
    const styles = await Promise.all(files.map((file) => Bun.file(`src/styles/${file}.css`).text()));
    await Bun.write(`${OUT_DIR}/${name}`, styles.join("\n"));
  }
  for (const page of PAGES) cpSync(page, `${OUT_DIR}/${page.split("/").pop() ?? page}`);
  await Bun.write(`${OUT_DIR}/manifest.json`, JSON.stringify({ ...manifest, version: packageJson.version }, null, 2));
  if (existsSync(ICON_DIR)) cpSync(ICON_DIR, `${OUT_DIR}/icons`, { recursive: true });
  cpSync(LOCALES_DIR, `${OUT_DIR}/_locales`, { recursive: true });
  console.log(`Built ${OUT_DIR}/ in ${Math.round(performance.now() - started)} ms`);
  return true;
}

/**
 * Rebuilds shortly after the last change in `src/`, so a burst of saves causes one build. A
 * change in `messages/` compiles the messages into `src/`, which then rebuilds.
 */
function watchSources(): void {
  let timer: Timer | undefined;
  watch("src", { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => void build(), REBUILD_DELAY_MS);
  });
  watch("messages", () => {
    Bun.spawnSync(["node", "scripts/i18n.ts"], { stdout: "inherit", stderr: "inherit" });
  });
  console.log("Watching src/ and messages/ for changes");
}

const succeeded = await build();
if (process.argv.includes("--watch")) watchSources();
else if (!succeeded) process.exit(1);
