/**
 * Shows the response of a web server in its page, when the extension's button is clicked there.
 *
 * @remarks
 * The click gives the extension access to the page in front until it is left, with the
 * permission `activeTab`. It first only asks for the page's content type. The stylesheet hides
 * the page until the view is ready, so it and the view only go into pages that are responses.
 *
 * @packageDocumentation
 */
import { formatOfResponse } from "../formats/response";
import { getLog } from "../log/logging";

/** The logger of this part of the background script. */
const log = getLog("background", "responses");

/** The view, as the content script brings it to local files. */
const VIEW = { styles: ["viewer.css"], scripts: ["content.js"] };

/** How long to wait before a page that refused is asked again, in milliseconds, each time. */
const RETRY_AFTER_MS = [20, 50, 100, 150];

/** What a page tells about itself. */
interface PageFacts {
  /** Its address. */
  readonly address: string;
  /** Its content type, such as `application/json`. */
  readonly contentType: string;
  /** Whether the extension already shows it, or tried to. */
  readonly isShown: boolean;
}

/**
 * Reads what a page tells about itself. It runs in the page, so it uses nothing from outside.
 *
 * @returns The facts.
 */
function readFacts(): PageFacts {
  return {
    address: location.href,
    contentType: document.contentType,
    isShown: document.querySelector(":root:is(.xb-root, [data-xb-failed])") !== null,
  };
}

/**
 * Asks the page of a browser tab about itself.
 *
 * @remarks
 * Edge and Chrome can report a click before the page's process knows of the access it gives,
 * and then refuse the question for some milliseconds. So it is asked again a few times.
 *
 * @param tabId - The browser tab.
 * @returns The facts, or undefined for pages the browser keeps to itself.
 */
async function askPage(tabId: number): Promise<PageFacts | undefined> {
  for (const wait of [...RETRY_AFTER_MS, null]) {
    try {
      const [answer] = await chrome.scripting.executeScript({
        target: { tabId },
        injectImmediately: true,
        func: readFacts,
      });
      return answer?.result;
    } catch (error) {
      log.debug("The page in front can't be asked {error}", { error, wait });
      if (wait !== null) await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return undefined;
}

/**
 * Brings the view into a page. If that fails, the page shows again as the browser shows it.
 *
 * @param tabId - The browser tab of the page.
 * @throws When the view can't run in the page.
 */
async function injectView(tabId: number): Promise<void> {
  const target = { tabId };
  await chrome.scripting.insertCSS({ target, files: VIEW.styles });
  try {
    await chrome.scripting.executeScript({ target, injectImmediately: true, files: VIEW.scripts });
  } catch (error) {
    await chrome.scripting.removeCSS({ target, files: VIEW.styles });
    throw error;
  }
}

/**
 * Shows the page of a browser tab in the view, if it is a response that isn't shown yet.
 *
 * @param tab - The browser tab. Its address is only known where the click gave access to the page.
 * @returns Whether it is one, and is shown now.
 */
export async function showResponse({ id: tabId, url }: chrome.tabs.Tab): Promise<boolean> {
  if (tabId === undefined || url?.startsWith("http") !== true) return false;
  const page = await askPage(tabId);
  if (!page || page.isShown) return false;
  const format = formatOfResponse(page.contentType, new URL(page.address));
  if (format === undefined) return false;
  try {
    await injectView(tabId);
    log.info("Showing {url} as {format}", { url: page.address, format, contentType: page.contentType });
    return true;
  } catch (error) {
    log.error("Could not show {url} {error}", { url: page.address, error });
    return false;
  }
}
