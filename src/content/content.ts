/**
 * Code Language Beautifier content script.
 *
 * @remarks
 * Runs on local files whose address ends in one of the extensions in manifest.json, and on the
 * responses of web servers the background script brings it to. It picks the language by the
 * extension or the content type, takes the file out of the page and shows its own view in the
 * same tab. It makes no network requests. It sends two kinds of messages, which stay
 * inside the extension. When the file moves to the workspace it sends the file's address and
 * name, and its text where it is known exactly or, as in Firefox, the workspace can't read the
 * file itself. Responses never move there. And it sends the entries of its log, for the background
 * script to store. It reads the settings the settings page stored in this browser and keeps the
 * searches run in each file there, but never in a private window, whose files also never move to
 * the workspace and whose log stays in the console. Besides the page it only uses the clipboard,
 * when a Copy button is clicked.
 *
 * It starts before the browser has read the file, so a file that goes to the workspace leaves
 * before it is read twice, and its tab closes as soon as it can.
 *
 * @packageDocumentation
 */
import { m } from "../paraglide/messages";
import { useLanguage } from "../shared/i18n";
import type { OpenedFile } from "../formats/core/language";
import { SearchHistory } from "../view/search/search-history";
import { loadSettings } from "../settings/stored-settings";
import { CLASS } from "../view/classes";
import type { PageActions } from "../view/components/toolbar";
import { createElement } from "../view/dom";
import { showAsPage } from "../view/page";
import { Viewer } from "../view/viewer";
import { readFileAsPage } from "../formats/xml/page-reader";
import { NEEDS_TEXT, OPEN_IN_WORKSPACE, type OpenRequest, opensInWorkspace } from "../shared/messages";
import { ALLOW_SITE, type AllowSiteMessage, SITE_ALLOWED } from "../shared/response-messages";
import { getLog, startLogging } from "../log/logging";
import { SCRIPT } from "../log/entry";
import { type PageSource, readPageSource } from "./page-source";

/** The logger of the content script. */
const log = getLog("content");

/**
 * Sends a request to the background script.
 *
 * @param request - The request.
 * @returns The answer, or false if none came.
 */
async function send(request: OpenRequest | AllowSiteMessage): Promise<unknown> {
  try {
    return await chrome.runtime.sendMessage(request);
  } catch (error) {
    log.warning("The background script didn't answer {error}", { error });
    return false;
  }
}

/**
 * Asks the background script to move the file to the workspace before the file is read. That
 * works where the workspace reads files by their address itself, as in Edge and Chrome.
 *
 * @param source - The file.
 * @returns Whether the workspace takes it. False where it needs the file's text.
 */
async function moveUnread({ url, name }: PageSource): Promise<boolean> {
  const isMoved = (await send({ type: OPEN_IN_WORKSPACE, url, name })) === true;
  if (isMoved) log.info("Moved {name} to the workspace before reading it", { name });
  return isMoved;
}

/**
 * Asks the background script to move the file to the workspace, which closes this tab or opens
 * in it. The file's text goes along where it is known exactly, or where the workspace can't
 * read the file by its address and asks for it.
 *
 * @param url - The file's address.
 * @param file - The file.
 * @returns Whether the workspace takes it.
 */
async function moveToWorkspace(url: string, file: OpenedFile<object>): Promise<boolean> {
  const request: OpenRequest = {
    type: OPEN_IN_WORKSPACE,
    url,
    name: file.fileName,
    ...(file.isSourceRebuilt ? {} : { text: file.sourceText }),
  };
  log.info("Moving {name} to the workspace", { name: request.name, withText: request.text !== undefined });
  const answer = await send(request);
  if (answer !== NEEDS_TEXT) return answer === true;
  const text = readFileAsPage(url);
  log.debug("The workspace needs the text of {name}, read it: {isRead}", { name: request.name, isRead: text !== null });
  return text !== null && (await send({ ...request, text })) === true;
}

/**
 * Sends a copy of the response to the workspace, while this tab stays open. Its text goes along,
 * so nothing asks the server again.
 *
 * @param source - The response.
 * @param file - The response as its language read it.
 * @returns Whether the workspace takes it. It takes none above the about 10 MB the browser keeps for it.
 */
async function copyToWorkspace({ url, name, language }: PageSource, file: OpenedFile<object>): Promise<boolean> {
  const response = {
    language: language.name,
    takenAt: Math.round(performance.timeOrigin),
    isRebuilt: file.isSourceRebuilt,
  };
  return (await send({ type: OPEN_IN_WORKSPACE, url, name, text: file.sourceText, response })) === true;
}

/**
 * Tells whether the page was reached with the browser's Back or Forward button.
 *
 * @returns Whether it was.
 */
function cameBack(): boolean {
  const [navigation] = performance.getEntriesByType("navigation");
  return navigation !== undefined && "type" in navigation && navigation.type === "back_forward";
}

/**
 * Waits until the browser has read the whole file into the page.
 *
 * @returns A promise that settles once the page is read.
 */
function whenRead(): Promise<void> {
  if (document.readyState !== "loading") return Promise.resolve();
  return new Promise((resolve) => {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        resolve();
      },
      { once: true },
    );
  });
}

/**
 * Returns what the toolbar offers for a local file.
 *
 * @param url - The file's address.
 * @param file - The file.
 * @returns The actions.
 */
function fileActions(url: string, file: OpenedFile<object>): PageActions {
  return {
    openInTabs: () => {
      void moveToWorkspace(url, file);
    },
  };
}

/**
 * Returns what the toolbar offers for a response: opening a copy of it in the workspace, and
 * allowing its website, unless it is allowed already.
 *
 * @remarks
 * Of broken XML most browsers give only the part before the error. A copy of that would look
 * like a whole response, so there is none.
 *
 * @param source - The response.
 * @param file - The response as its language read it.
 * @param showNotice - Shows a note over the view.
 * @returns The actions.
 */
function responseActions(
  source: PageSource,
  file: OpenedFile<object>,
  showNotice: (notice: HTMLElement | null) => void,
): PageActions {
  const takeSnapshot = async (): Promise<void> => {
    const isTaken = await copyToWorkspace(source, file);
    const notice = isTaken ? null : createElement("p", CLASS.fileNote, m.snapshotFailed());
    notice?.setAttribute("role", "alert");
    showNotice(notice);
  };
  const alwaysFormat = (): void => {
    void send({ type: ALLOW_SITE, site: location.hostname });
  };
  return {
    ...(file.error && file.isSourceRebuilt ? {} : { takeSnapshot: () => void takeSnapshot() }),
    ...(Object.hasOwn(globalThis, SITE_ALLOWED) ? {} : { alwaysFormat }),
  };
}

/**
 * Shows the file or response in this tab, or moves a file to the workspace when the settings say
 * files open there.
 *
 * @param source - What the page shows.
 * @returns A promise that settles once it is shown or moved.
 */
async function start(source: PageSource): Promise<void> {
  const { language, url, isLocalFile } = source;
  const settings = await loadSettings();
  const isPrivate = chrome.extension?.inIncognitoContext === true;
  startLogging({ script: SCRIPT.content, settings, keeping: isPrivate ? "none" : "send" });
  useLanguage(settings.language);
  const moves = isLocalFile && opensInWorkspace(settings.openFilesIn, isPrivate, location.hash, cameBack());
  if (moves && (await moveUnread(source))) return;
  await whenRead();
  const started = performance.now();
  const file = language.open(document, settings);
  log.info("Opened {name} as {language}", {
    name: file.fileName,
    url,
    language: language.name,
    characters: file.sourceText.length,
    ...file.stats,
    hasError: file.error !== null,
    ms: Math.round(performance.now() - started),
  });
  if (moves && (await moveToWorkspace(url, file))) return;
  const history = settings.rememberSearches && !isPrivate ? new SearchHistory(url, settings.searchesPerFile) : null;
  const showNotice = (notice: HTMLElement | null): void => {
    viewer.setNotice(notice);
  };
  const actions = isPrivate ? {} : isLocalFile ? fileActions(url, file) : responseActions(source, file, showNotice);
  const viewer = new Viewer(file, settings, history, actions);
  showAsPage(viewer.element, file.fileName, settings);
  log.debug("Showed {name} in its own tab", { name: file.fileName, ms: Math.round(performance.now() - started) });
}

const isAlreadyShown = document.getElementsByClassName(CLASS.root).length > 0;
const source = isAlreadyShown ? undefined : readPageSource(document);
if (source) {
  start(source).catch((error: unknown) => {
    log.fatal("The file could not be shown {error}", { error });
    // viewer.css hides the browser's page until the view replaces it, so it shows again
    void whenRead().then(() => {
      document.firstElementChild?.setAttribute("data-xb-failed", "");
    });
    throw error;
  });
} else if (!isAlreadyShown) {
  // The tab went on to another page before the view arrived, which viewer.css must not hide
  document.documentElement.setAttribute("data-xb-failed", "");
}
