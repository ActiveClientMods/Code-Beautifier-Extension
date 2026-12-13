/**
 * Code Language Beautifier content script.
 *
 * @remarks
 * Runs only on local files whose address ends in one of the extensions in manifest.json. It
 * picks the language by the extension, takes the file out of the page and shows its own view
 * in the same tab. It makes no network requests. It sends two kinds of messages, which stay
 * inside the extension. When the file moves to the workspace it sends the file's address and
 * name, and its text where it is known exactly or, as in Firefox, the workspace can't read the
 * file itself. And it sends the entries of its log, for the background script to store. It
 * reads the settings the settings page stored in this browser and keeps the searches run in
 * each file there, but never in a private window, whose files also never move to the workspace
 * and whose log stays in the console. Besides the page it only uses the clipboard, when a Copy
 * button is clicked.
 *
 * It starts before the browser has read the file, so a file that goes to the workspace leaves
 * before it is read twice, and its tab closes as soon as it can.
 *
 * @packageDocumentation
 */
import { useLanguage } from "../shared/i18n";
import type { Language, OpenedFile } from "../formats/core/language";
import { languageOf } from "../formats/languages";
import { SearchHistory } from "../view/search/search-history";
import { loadSettings } from "../settings/stored-settings";
import { CLASS } from "../view/classes";
import { showAsPage } from "../view/page";
import { Viewer } from "../view/viewer";
import { readFileAsPage } from "../formats/xml/page-reader";
import { NEEDS_TEXT, OPEN_IN_WORKSPACE, type OpenRequest, opensInWorkspace } from "../shared/messages";
import { getLog, startLogging } from "../log/logging";
import { SCRIPT } from "../log/entry";

/** The logger of the content script. */
const log = getLog("content");

/** The file's address, without its hash. */
const fileUrl = location.href.split("#")[0] ?? location.href;

/** The file's name, the last part of its address, as each language names the file it opens. */
const fileName = decodeURIComponent(location.pathname.split("/").pop() ?? "");

/**
 * Sends a request to the background script.
 *
 * @param request - The request.
 * @returns The answer, or false if none came.
 */
async function send(request: OpenRequest): Promise<unknown> {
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
 * @returns Whether the workspace takes it. False where it needs the file's text.
 */
async function moveUnread(): Promise<boolean> {
  const isMoved = (await send({ type: OPEN_IN_WORKSPACE, url: fileUrl, name: fileName })) === true;
  if (isMoved) log.info("Moved {name} to the workspace before reading it", { name: fileName });
  return isMoved;
}

/**
 * Asks the background script to move the file to the workspace, which closes this tab or opens
 * in it. The file's text goes along where it is known exactly, or where the workspace can't
 * read the file by its address and asks for it.
 *
 * @param file - The file.
 * @returns Whether the workspace takes it.
 */
async function moveToWorkspace(file: OpenedFile<object>): Promise<boolean> {
  const request: OpenRequest = {
    type: OPEN_IN_WORKSPACE,
    url: fileUrl,
    name: file.fileName,
    ...(file.isSourceRebuilt ? {} : { text: file.sourceText }),
  };
  log.info("Moving {name} to the workspace", { name: request.name, withText: request.text !== undefined });
  const answer = await send(request);
  if (answer !== NEEDS_TEXT) return answer === true;
  const text = readFileAsPage(fileUrl);
  log.debug("The workspace needs the text of {name}, read it: {isRead}", { name: request.name, isRead: text !== null });
  return text !== null && (await send({ ...request, text })) === true;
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
 * Shows the file in this tab, or moves it to the workspace when the settings say files open there.
 *
 * @param language - The file's language.
 * @returns A promise that settles once the file is shown or moved.
 */
async function start(language: Language): Promise<void> {
  const settings = await loadSettings();
  const isPrivate = chrome.extension?.inIncognitoContext === true;
  startLogging({ script: SCRIPT.content, settings, keeping: isPrivate ? "none" : "send" });
  useLanguage(settings.language);
  const moves = opensInWorkspace(settings.openFilesIn, isPrivate, location.hash, cameBack());
  if (moves && (await moveUnread())) return;
  await whenRead();
  const started = performance.now();
  const file = language.open(document, settings);
  log.info("Opened {name} as {language}", {
    name: file.fileName,
    url: fileUrl,
    language: language.name,
    characters: file.sourceText.length,
    ...file.stats,
    hasError: file.error !== null,
    ms: Math.round(performance.now() - started),
  });
  if (moves && (await moveToWorkspace(file))) return;
  const history = settings.rememberSearches && !isPrivate ? new SearchHistory(fileUrl, settings.searchesPerFile) : null;
  const openInTabs = isPrivate
    ? null
    : (): void => {
        void moveToWorkspace(file);
      };
  showAsPage(new Viewer(file, settings, history, openInTabs).element, file.fileName, settings.theme);
  log.debug("Showed {name} in its own tab", { name: file.fileName, ms: Math.round(performance.now() - started) });
}

const isAlreadyShown = document.getElementsByClassName(CLASS.root).length > 0;
const language = languageOf(location.pathname);
if (language && !isAlreadyShown) {
  start(language).catch((error: unknown) => {
    log.fatal("The file could not be shown {error}", { error });
    // viewer.css hides the browser's page until the view replaces it, so it shows again
    void whenRead().then(() => {
      document.firstElementChild?.setAttribute("data-xb-failed", "");
    });
    throw error;
  });
}
