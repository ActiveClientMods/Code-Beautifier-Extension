/**
 * Runs the small script that looks for responses on the websites the user allowed.
 *
 * @packageDocumentation
 */
import { getLog } from "../log/logging";
import { loadAllowedSites } from "../shared/sites";

/** The logger of this part of the background script. */
const log = getLog("background", "sites");

/** The script as the browser knows it. */
const DETECTOR = { id: "detect", js: ["detect.js"], runAt: "document_start" } as const;

/** The last registration, which the next one waits for, so two changes never cross. */
let last: Promise<void> = Promise.resolve();

/** Registers the script for exactly the websites that are allowed now, in place of those before. */
async function register(): Promise<void> {
  const { patterns, isEverywhere, sites } = await loadAllowedSites();
  const known = await chrome.scripting.getRegisteredContentScripts({ ids: [DETECTOR.id] });
  if (known.length > 0) await chrome.scripting.unregisterContentScripts({ ids: [DETECTOR.id] });
  if (patterns.length > 0) await chrome.scripting.registerContentScripts([{ ...DETECTOR, matches: patterns }]);
  log.info("Looking for responses on {count} allowed sites, everywhere: {isEverywhere}", {
    count: sites.size,
    isEverywhere,
  });
}

/**
 * Keeps the script registered for the allowed websites. Call it once, as the background script starts.
 *
 * @remarks
 * The browser's own settings can change the permissions too, so every change is followed. An
 * update of the extension removes the registration, so it is made again then.
 */
export function followAllowedSites(): void {
  const update = (): void => {
    last = last.then(register).catch((error: unknown) => {
      log.error("Could not follow the allowed sites {error}", { error });
    });
  };
  chrome.runtime.onInstalled.addListener(update);
  chrome.runtime.onStartup.addListener(update);
  chrome.permissions.onAdded.addListener(update);
  chrome.permissions.onRemoved.addListener(update);
}
