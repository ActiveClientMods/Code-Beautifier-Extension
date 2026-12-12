/**
 * Code Language Beautifier background script.
 *
 * @remarks
 * It listens to the extension's button in the browser's toolbar, which brings the workspace to
 * the front, or opens it when it is not open. It also moves a local file to the workspace when
 * the file's page asks: it keeps the request in session storage, where the workspace takes it,
 * and closes the file's own browser tab. It keeps the log of the content scripts, which can't
 * open the extension's IndexedDB. It reads no files and makes no network requests.
 *
 * @packageDocumentation
 */
import { SCRIPT } from "../log/entry";
import { getLog, keepEntries, startLogging } from "../log/logging";
import { loadSettings } from "../settings/stored-settings";
import {
  FOCUS_WORKSPACE,
  isMessageLike,
  NEEDS_TEXT,
  OPEN_REQUEST_PREFIX,
  type OpenRequest,
  readLogEntries,
  readOpenRequest,
  WORKSPACE_PAGE,
  WORKSPACE_STARTED,
} from "../shared/messages";

/** The logger of the background script. */
const log = getLog("background");

/** How long a workspace that was just opened may take to answer, in milliseconds, before another one is opened. */
const STARTING_MS = 10_000;

/**
 * Until when the workspace opened last may still be starting, so requests wait for it instead of
 * opening another. It ends as soon as the workspace tells it has started.
 */
let startingUntil = 0;

/**
 * Asks an open workspace to come to the front.
 *
 * @returns Whether a workspace answered.
 */
async function focusWorkspace(): Promise<boolean> {
  const isOpen = (await chrome.runtime.sendMessage(FOCUS_WORKSPACE).catch(() => false)) === true;
  log.debug("Asked the workspace to come to the front, open: {isOpen}", { isOpen });
  return isOpen;
}

/**
 * Tells whether the extension's pages may read local files by their address, as in Edge and
 * Chrome. Firefox doesn't let them, so there the workspace needs the text of each file.
 *
 * @returns Whether they may.
 */
async function canReadFiles(): Promise<boolean> {
  return (await chrome.extension?.isAllowedFileSchemeAccess?.().catch(() => false)) === true;
}

/**
 * Opens the workspace in a new browser tab, unless one is still starting.
 *
 * @param place - The window to open it in, and its place there. A new tab at the end of the current window when missing.
 * @returns A promise that settles once the tab is open.
 */
async function openWorkspace(place?: { readonly windowId: number; readonly index: number }): Promise<void> {
  if (Date.now() < startingUntil) {
    log.debug("The workspace is still starting, so no other opens");
    return;
  }
  startingUntil = Date.now() + STARTING_MS;
  log.info("Opening the workspace", { ...place });
  await chrome.tabs.create({ url: chrome.runtime.getURL(WORKSPACE_PAGE), ...place });
}

/**
 * Hands a file to the workspace: it waits in session storage until the workspace takes it,
 * and the workspace comes to the front, or opens next to the file's tab.
 *
 * @param request - The file.
 * @param tab - The browser tab the file is open in.
 * @returns A promise that settles once the workspace has the request or is opening.
 */
async function moveToWorkspace(request: OpenRequest, tab: chrome.tabs.Tab): Promise<void> {
  const key = `${OPEN_REQUEST_PREFIX}${String(Date.now())}:${crypto.randomUUID()}`;
  await chrome.storage.session.set({ [key]: request });
  log.info("Handed {name} to the workspace", { name: request.name, key, withText: request.text !== undefined });
  if (!(await focusWorkspace())) await openWorkspace({ windowId: tab.windowId, index: tab.index + 1 });
}

/**
 * Answers a request to move a file to the workspace.
 *
 * @param request - The file.
 * @param tab - The browser tab the file is open in.
 * @returns True once the workspace has the file, or {@link NEEDS_TEXT} if it needs the file's text first.
 */
async function answerOpenRequest(request: OpenRequest, tab: chrome.tabs.Tab): Promise<true | typeof NEEDS_TEXT> {
  if (request.text === undefined && !(await canReadFiles())) {
    log.debug("The workspace can't read {name} itself, so it needs the text", { name: request.name });
    return NEEDS_TEXT;
  }
  await moveToWorkspace(request, tab);
  return true;
}

chrome.action.onClicked.addListener(() => {
  log.debug("The button in the toolbar was clicked");
  void focusWorkspace().then((isOpen) => (isOpen ? undefined : openWorkspace()));
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const entries = readLogEntries(message);
  if (entries) {
    // The log of private windows stays in them
    if (sender.tab?.incognito !== true) keepEntries(entries);
    sendResponse(true);
    return undefined;
  }
  if (isMessageLike(message, WORKSPACE_STARTED)) {
    log.debug("The workspace has started");
    startingUntil = 0;
    return undefined;
  }
  const request = readOpenRequest(message);
  const tab = sender.tab;
  if (!request || tab?.id === undefined || tab.incognito) return undefined;
  const tabId = tab.id;
  log.debug("Asked to move {name} to the workspace", { name: request.name, tab: tabId });
  answerOpenRequest(request, tab).then(
    (answer) => {
      sendResponse(answer);
      if (answer === true) void chrome.tabs.remove(tabId);
    },
    (error: unknown) => {
      log.error("Could not move {name} to the workspace {error}", { name: request.name, error });
      sendResponse(false);
    },
  );
  return true;
});

void loadSettings().then((settings) => {
  startLogging({ script: SCRIPT.background, level: settings.logLevel, keeping: "store" });
});
