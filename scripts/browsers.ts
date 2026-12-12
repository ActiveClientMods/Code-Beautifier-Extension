/**
 * Where the browsers the scripts and tests drive are installed.
 *
 * @packageDocumentation
 */
import fs from "node:fs";

/** The browsers, with their extensions page and the usual places of their executable. */
export const BROWSERS = {
  edge: {
    extensionsPage: "edge://extensions/",
    paths: [
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/usr/bin/microsoft-edge",
    ],
  },
  chrome: {
    extensionsPage: "chrome://extensions/",
    paths: [
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/usr/bin/google-chrome",
    ],
  },
  firefox: {
    extensionsPage: "about:addons",
    paths: [
      "C:/Program Files/Mozilla Firefox/firefox.exe",
      "C:/Program Files (x86)/Mozilla Firefox/firefox.exe",
      "/Applications/Firefox.app/Contents/MacOS/firefox",
      "/usr/bin/firefox",
    ],
  },
} as const;

/** A browser the scripts and tests can run. */
export type BrowserName = keyof typeof BROWSERS;

/**
 * Finds the executable of a browser.
 *
 * @param name - Which browser.
 * @returns The path of its executable.
 * @throws When the browser is not installed in a known place and `BROWSER_PATH` is not set.
 */
export function findBrowser(name: BrowserName): string {
  const found = process.env["BROWSER_PATH"] ?? BROWSERS[name].paths.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error(`${name} not found. Set BROWSER_PATH to its executable.`);
  return found;
}

/**
 * Finds Edge, or Chrome when Edge is not installed.
 *
 * @returns The path of the executable.
 * @throws When neither is installed in a known place and `BROWSER_PATH` is not set.
 */
export function findAnyBrowser(): string {
  try {
    return findBrowser("edge");
  } catch {
    return findBrowser("chrome");
  }
}
