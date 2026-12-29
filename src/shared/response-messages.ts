/**
 * What the scripts tell each other about responses. Apart from the other messages, so the
 * script that looks for responses stays small.
 *
 * @packageDocumentation
 */

/** Asks the background script to bring the view into the page of a response. It answers whether it did, once that is done. */
export const SHOW_RESPONSE = { type: "show-response" } as const;

/** The type of the message that asks for the settings page, to allow the website of a response. */
export const ALLOW_SITE = "allow-site";

/** The part of the settings page's address that names the website to allow. */
export const ALLOW_PARAMETER = "allow";

/**
 * Set on the global object of the extension's scripts in a page when its website is allowed.
 * The scripts of the page itself don't see it.
 */
export const SITE_ALLOWED = "xbSiteAllowed";

/** Asks for the settings page, to allow the website of a response. */
export interface AllowSiteMessage {
  /** Tells this message apart from the others the background script gets. */
  readonly type: typeof ALLOW_SITE;
  /** The host of the website, such as `api.example.com`. */
  readonly site: string;
}
