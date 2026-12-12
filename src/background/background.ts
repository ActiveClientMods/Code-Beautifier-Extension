/**
 * Code Language Beautifier background script.
 *
 * @remarks
 * It listens to the extension's button in the browser's toolbar, which brings the workspace to
 * the front, or opens it when it is not open. It also moves a local file to the workspace when
 * the file's page asks: it keeps the request in session storage, where the workspace takes it,
 * and closes the file's own browser tab. It reads no files and makes no network requests.
 *
 * @packageDocumentation
 */
import {
  FOCUS_WORKSPACE,
  isMessageLike,
  NEEDS_TEXT,
  OPEN_REQUEST_PREFIX,
  type OpenRequest,
  readOpenRequest,
  WORKSPACE_PAGE,
  WORKSPACE_STARTED,
} from "../shared/messages";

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
  return (await chrome.runtime.sendMessage(FOCUS_WORKSPACE).catch(() => false)) === true;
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
  if (Date.now() < startingUntil) return;
  startingUntil = Date.now() + STARTING_MS;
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
  if (request.text === undefined && !(await canReadFiles())) return NEEDS_TEXT;
  await moveToWorkspace(request, tab);
  return true;
}

chrome.action.onClicked.addListener(() => {
  void focusWorkspace().then((isOpen) => (isOpen ? undefined : openWorkspace()));
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (isMessageLike(message, WORKSPACE_STARTED)) {
    startingUntil = 0;
    return undefined;
  }
  const request = readOpenRequest(message);
  const tab = sender.tab;
  if (!request || tab?.id === undefined || tab.incognito) return undefined;
  const tabId = tab.id;
  answerOpenRequest(request, tab).then(
    (answer) => {
      sendResponse(answer);
      if (answer === true) void chrome.tabs.remove(tabId);
    },
    () => {
      sendResponse(false);
    },
  );
  return true;
});
