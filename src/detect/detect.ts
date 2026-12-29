/**
 * The small script that looks for responses on the websites the user allowed.
 *
 * @remarks
 * It runs on every page of these websites, so it does as little as it can: it looks at the
 * page's content type and does nothing more on a page that is no response. For a response it
 * asks the background script to bring the view, which is far larger. It imports no part of it.
 *
 * @packageDocumentation
 */
import { formatOfResponse } from "../formats/response";
import { SHOW_RESPONSE, SITE_ALLOWED } from "../shared/response-messages";

/** The namespaces of web pages and pictures, which servers may also send as plain XML. */
const SHOWN_BY_BROWSER: readonly (string | null)[] = ["http://www.w3.org/1999/xhtml", "http://www.w3.org/2000/svg"];

/**
 * Tells whether an XML page has a look of its own: it is a web page or a picture, or it names a
 * stylesheet. It is left as the website intended, and a click on the button still formats it.
 *
 * @param page - The page, of which the browser has read the root element.
 * @returns Whether it has.
 */
function hasOwnLook(page: Document): boolean {
  if (SHOWN_BY_BROWSER.includes(page.documentElement.namespaceURI)) return true;
  return Array.from(page.childNodes).some((node) => node.nodeName === "xml-stylesheet");
}

/**
 * Asks the background script for the view, and hides the plain text until it answered, so it
 * doesn't flash up. By then the view's own stylesheet hides it, or it shows again.
 *
 * @remarks
 * XML isn't hidden: its root element belongs to the response, and the style would become part of it.
 *
 * @param isXml - Whether the response is XML.
 */
async function askForView(isXml: boolean): Promise<void> {
  const { style } = document.documentElement;
  if (!isXml) style.contentVisibility = "hidden";
  await chrome.runtime.sendMessage(SHOW_RESPONSE).catch(() => undefined);
  if (!isXml) style.contentVisibility = "";
}

const format = formatOfResponse(document.contentType, location);
if (format !== undefined) {
  Object.assign(globalThis, { [SITE_ALLOWED]: true });
  const isXml = format === "xml";
  if (!isXml || !hasOwnLook(document)) void askForView(isXml);
}
