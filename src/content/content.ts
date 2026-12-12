/**
 * Code Language Beautifier content script.
 *
 * @remarks
 * Runs only on local files whose address ends in one of the extensions in manifest.json. It
 * picks the language by the extension, takes the file out of the page and shows its own view
 * in the same tab. It makes no network requests. It sends one message, which stays inside the
 * extension, when the file moves to the workspace: the file's address and name, and its text
 * where it is known exactly or, as in Firefox, the workspace can't read the file itself. It reads the settings the settings page stored in this browser and
 * keeps the searches run in each file there, but never in a private window, whose files also
 * never move to the workspace. Besides the page it only uses the clipboard, when a Copy button
 * is clicked.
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

/** The file's address, without its hash. */
const fileUrl = location.href.split("#")[0] ?? location.href;

/**
 * Sends a request to the background script.
 *
 * @param request - The request.
 * @returns The answer, or false if none came.
 */
async function send(request: OpenRequest): Promise<unknown> {
  try {
    return await chrome.runtime.sendMessage(request);
  } catch {
    return false;
  }
}

/**
 * Asks the background script to move the file to the workspace, which closes this tab. The
 * file's text goes along where it is known exactly, or where the workspace can't read the file
 * by its address and asks for it.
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
  const answer = await send(request);
  if (answer !== NEEDS_TEXT) return answer === true;
  const text = readFileAsPage(fileUrl);
  return text !== null && (await send({ ...request, text })) === true;
}

/**
 * Shows the file in this tab, or moves it to the workspace when the settings say files open there.
 *
 * @param language - The file's language.
 * @returns A promise that settles once the file is shown or moved.
 */
async function start(language: Language): Promise<void> {
  const settings = await loadSettings();
  useLanguage(settings.language);
  const isPrivate = chrome.extension?.inIncognitoContext === true;
  const file = language.open(document, settings);
  if (opensInWorkspace(settings.openFilesIn, isPrivate, location.hash) && (await moveToWorkspace(file))) return;
  const history = settings.rememberSearches && !isPrivate ? new SearchHistory(fileUrl, settings.searchesPerFile) : null;
  const openInTabs = isPrivate
    ? null
    : (): void => {
        void moveToWorkspace(file);
      };
  showAsPage(new Viewer(file, settings, history, openInTabs).element, file.fileName, settings.theme);
}

const isAlreadyShown = document.getElementsByClassName(CLASS.root).length > 0;
const language = languageOf(location.pathname);
if (language && !isAlreadyShown) {
  start(language).catch((error: unknown) => {
    // viewer.css hides the browser's page until the view replaces it, so it shows again
    document.firstElementChild?.setAttribute("data-xb-failed", "");
    throw error;
  });
}
