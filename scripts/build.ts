/**
 * Builds the loadable extension into `dist/` for Edge and Chrome and into `dist-firefox/` for Firefox.
 *
 * @remarks
 * `src/content/content.ts` is bundled into the content script, `src/detect/detect.ts` into the script that
 * looks for responses on allowed websites, `src/background/background.ts` into the background
 * script, `src/options/options.ts` into the settings page and `src/workspace/workspace.ts` into
 * the workspace, and `manifest.json` is written with the version from `package.json`. The
 * description in the browser's list of extensions comes from `_locales/`. The stylesheets
 * are joined in order but otherwise left as written: Bun's CSS bundler would rewrite modern
 * CSS such as `light-dark()` for old browsers, which the extension does not support anyway.
 * Run with `--watch` to rebuild on every change in `src/` and `messages/`.
 *
 * Both folders hold the same files, and only their manifests differ. Edge and Chrome run the
 * background script as a service worker, and list `background.scripts` as an error. Firefox runs
 * it from `background.scripts`, as it has no service workers for extensions. So each manifest
 * leaves out the keys of the other browsers. Firefox also gets no permission for local files,
 * which only lets Edge and Chrome move a file to the workspace sooner.
 *
 * @packageDocumentation
 */
import { cpSync, existsSync, mkdirSync, rmSync, watch } from "node:fs";
import packageJson from "../package.json";
import manifest from "../src/manifest.json";

/** The extension for Edge and Chrome. */
const OUT_DIR = "dist";
/** The extension for Firefox. */
const FIREFOX_DIR = "dist-firefox";
/** The name and description of the extension in each language, as the browser reads them. */
const LOCALES_DIR = "src/_locales";
/** The scripts, each bundled into one file. */
const SCRIPTS = [
  { entry: "src/content/content.ts", name: "content.js" },
  { entry: "src/detect/detect.ts", name: "detect.js" },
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
 * Returns an object without some of its keys.
 *
 * @param object - The object.
 * @param keys - The keys to leave out.
 * @returns A copy without them.
 */
function without<T extends object, K extends keyof T>(object: T, ...keys: K[]): Omit<T, K> {
  return Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key as K))) as Omit<T, K>;
}

/**
 * Returns the manifest for Edge and Chrome: the background script as a service worker, and no
 * settings for Firefox.
 *
 * @returns The manifest, with the version from `package.json`.
 */
function chromiumManifest(): object {
  return { ...without(manifest, "browser_specific_settings"), version: packageJson.version };
}

/**
 * Returns the manifest for Firefox: the background script in `background.scripts`, and no
 * lowest version of Chrome or permission for local files.
 *
 * @returns The manifest, with the version from `package.json`.
 */
function firefoxManifest(): object {
  return {
    ...without(manifest, "minimum_chrome_version", "host_permissions"),
    version: packageJson.version,
    background: { scripts: [manifest.background.service_worker] },
  };
}

/**
 * Builds everything once.
 *
 * @returns Whether the build succeeded.
 */
async function build(): Promise<boolean> {
  const started = performance.now();
  rmSync(OUT_DIR, { recursive: true, force: true });
  rmSync(FIREFOX_DIR, { recursive: true, force: true });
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
  if (existsSync(ICON_DIR)) cpSync(ICON_DIR, `${OUT_DIR}/icons`, { recursive: true });
  cpSync(LOCALES_DIR, `${OUT_DIR}/_locales`, { recursive: true });
  cpSync(OUT_DIR, FIREFOX_DIR, { recursive: true });
  await Bun.write(`${OUT_DIR}/manifest.json`, JSON.stringify(chromiumManifest(), null, 2));
  await Bun.write(`${FIREFOX_DIR}/manifest.json`, JSON.stringify(firefoxManifest(), null, 2));
  console.log(`Built ${OUT_DIR}/ and ${FIREFOX_DIR}/ in ${Math.round(performance.now() - started)} ms`);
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
