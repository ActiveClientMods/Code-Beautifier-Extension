/**
 * The websites whose responses are formatted without a click, as the browser's permissions name them.
 *
 * @remarks
 * The browser's permissions are the only list of them, so it can't disagree with what the
 * extension may do. A permission is a pattern such as `*://api.example.com/*`. It has no port,
 * as browsers don't tell the ports of a host apart there.
 *
 * @packageDocumentation
 */

/** The pattern of every website. */
export const EVERY_SITE = "*://*/*";

/** The patterns that stand for every website, as the browser may write them. */
const EVERY_SITE_PATTERNS: readonly string[] = [EVERY_SITE, "http://*/*", "https://*/*", "<all_urls>"];

/** A pattern for a website: the scheme, the host and any path. */
const SITE_PATTERN = /^(?:\*|https?):\/\/([^/]+)\/\*$/;

/**
 * A host that a pattern can name: its name, or `*.` and a name for all hosts under it. Edge and
 * Chrome read `no site` as the host `no%20site`, which is none.
 */
const HOST = /^(?:\*\.)?[^*%\s]+$/;

/**
 * Reads a website as the user typed it.
 *
 * @param text - Its host, with or without a port, or a whole address, such as `localhost:8080`,
 *   `https://api.example.com/v1/users` or `*.example.com`.
 * @returns The host, such as `api.example.com`, or undefined if the text names none.
 */
export function readSite(text: string): string | undefined {
  const typed = text.trim();
  const address = typed.includes("://") ? typed : `http://${typed}`;
  if (!URL.canParse(address)) return undefined;
  const { protocol, hostname } = new URL(address);
  const isWebsite = protocol === "http:" || protocol === "https:";
  return isWebsite && HOST.test(hostname) ? hostname : undefined;
}

/**
 * Returns the pattern the browser knows a website by.
 *
 * @param site - The host of the website.
 * @returns The pattern.
 */
export function patternOf(site: string): string {
  return `*://${site}/*`;
}

/** What the extension may format without a click. */
export interface AllowedSites {
  /** Whether it may on every website. */
  readonly isEverywhere: boolean;
  /** The single websites, in alphabetical order, each with its patterns, of which the browser may have several. */
  readonly sites: ReadonlyMap<string, readonly string[]>;
  /** The patterns of all of them, for the browser to run a script there. */
  readonly patterns: readonly string[];
}

/**
 * Reads which websites the browser's permissions allow.
 *
 * @param origins - The patterns the extension has permission for, those of local files among them.
 * @returns The websites.
 */
export function readAllowedSites(origins: readonly string[]): AllowedSites {
  const every = origins.filter((origin) => EVERY_SITE_PATTERNS.includes(origin));
  const sites = new Map<string, string[]>();
  for (const origin of origins.filter((origin) => !every.includes(origin)).sort()) {
    const host = SITE_PATTERN.exec(origin)?.[1];
    if (host !== undefined) sites.set(host, [...(sites.get(host) ?? []), origin]);
  }
  return {
    isEverywhere: every.length > 0,
    sites: new Map([...sites].sort(([a], [b]) => a.localeCompare(b))),
    patterns: [...every, ...[...sites.values()].flat()],
  };
}

/**
 * Asks the browser which websites are allowed.
 *
 * @returns The websites.
 */
export async function loadAllowedSites(): Promise<AllowedSites> {
  return readAllowedSites((await chrome.permissions.getAll()).origins ?? []);
}
