/**
 * Code Language Beautifier background script.
 *
 * @remarks
 * It listens to the extension's button in the browser's toolbar. On the response of a web
 * server the button shows it in the view, see `responses.ts`. Everywhere else it brings the
 * workspace to the front, or opens it when it is not open. It also moves a local file to the workspace when
 * the file's page asks, and copies a response there: it keeps the request in session storage, where the workspace takes it,
 * and closes the file's own browser tab, or opens the workspace in it when none is open. It
 * keeps the log of the content scripts, which can't open the extension's IndexedDB. It reads no files and makes no network requests.
 *
 * In Edge and Chrome the permission for local files lets it see the address of a browser tab
 * that opens a local file, so it moves the file as soon as the tab is created, before the
 * browser reads it. It looks at no other address.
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
  opensInWorkspace,
  readFileAddress,
  readLogEntries,
  readOpenRequest,
  WORKSPACE_PAGE,
  WORKSPACE_STARTED,
} from "../shared/messages";
import { ALLOW_PARAMETER, ALLOW_SITE, SHOW_RESPONSE } from "../shared/response-messages";
import { readSite } from "../shared/sites";
import { isObject, isString } from "../shared/guards";
import { showResponse } from "./responses";
import { followAllowedSites } from "./sites";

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
 * What becomes of a file's own browser tab once the workspace has the file: it closes, or the
 * workspace opens in it. A tab whose file moved as the tab was created has `moved` already. The
 * tab of a response stays, so the response can be asked for again there and compared.
 */
type FileTabFate = "close" | "workspace" | "moved" | "stay";

/** The addresses the content script runs on, such as `file:///*.xml`. */
const FILE_MATCHES = (chrome.runtime.getManifest().content_scripts ?? []).flatMap(({ matches }) => matches ?? []);

/**
 * The files that move to the workspace as their browser tab is created, by the tab, with
 * whether they moved. The file's page may still ask to move, and is told then that it has.
 */
const earlyMoves = new Map<number, { readonly url: string; readonly isMoved: Promise<boolean> }>();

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
 * Keeps a request in session storage, where it waits until the workspace takes it.
 *
 * @param request - The request.
 * @throws When it is too large for the storage, which holds about 10 MB.
 */
async function keepRequest(request: OpenRequest): Promise<void> {
  const key = `${OPEN_REQUEST_PREFIX}${String(Date.now())}:${crypto.randomUUID()}`;
  await chrome.storage.session.set({ [key]: request });
  log.info("Handed {name} to the workspace", { name: request.name, key, withText: request.text !== undefined });
}

/**
 * Hands a copy of a response to the workspace, which comes to the front or opens next to the response.
 *
 * @param request - The response.
 * @param tab - The browser tab of the response.
 */
async function copyToWorkspace(request: OpenRequest, tab: chrome.tabs.Tab): Promise<void> {
  // A response that is too large must not bring the workspace to the front
  await keepRequest(request);
  if (!(await focusWorkspace())) await openWorkspace({ windowId: tab.windowId, index: tab.index + 1 });
}

/**
 * Hands a file to the workspace: it waits in session storage until the workspace takes it. An
 * open workspace comes to the front. When none is open or starting, one opens in the file's
 * own browser tab, so no tab opens only to close again.
 *
 * @remarks
 * Firefox may keep the file's page in its back-forward cache, where it would come back empty
 * after Back, so there the workspace opens in a new tab next to the file's tab, which closes.
 * Its pages can't read files by their address, so that is what `canReadFiles` tells apart.
 *
 * @param request - The file.
 * @param tab - The browser tab the file is open in.
 * @param canReadFiles - Whether the workspace reads files by their address, as in Edge and Chrome.
 * @returns What becomes of the file's tab.
 */
async function moveToWorkspace(
  request: OpenRequest,
  tab: chrome.tabs.Tab,
  canReadFiles: boolean,
): Promise<FileTabFate> {
  const [, isOpen] = await Promise.all([keepRequest(request), focusWorkspace()]);
  if (isOpen) return "close";
  if (!canReadFiles || Date.now() < startingUntil) {
    await openWorkspace({ windowId: tab.windowId, index: tab.index + 1 });
    return "close";
  }
  startingUntil = Date.now() + STARTING_MS;
  log.info("Opening the workspace in the tab of {name}", { name: request.name, tab: tab.id });
  return "workspace";
}

/**
 * Answers a request to open a file or response in the workspace.
 *
 * @param request - The file or response.
 * @param tab - The browser tab it is open in.
 * @returns What becomes of the file's tab once the workspace has the file, or {@link NEEDS_TEXT} if it needs the file's text first.
 */
async function answerOpenRequest(request: OpenRequest, tab: chrome.tabs.Tab): Promise<FileTabFate | typeof NEEDS_TEXT> {
  if (request.response) {
    await copyToWorkspace(request, tab);
    return "stay";
  }
  const early = tab.id === undefined ? undefined : earlyMoves.get(tab.id);
  if (early?.url === request.url && (await early.isMoved)) {
    log.debug("{name} moved to the workspace as its tab was created", { name: request.name });
    return "moved";
  }
  const canRead = await canReadFiles();
  if (request.text === undefined && !canRead) {
    log.debug("The workspace can't read {name} itself, so it needs the text", { name: request.name });
    return NEEDS_TEXT;
  }
  return moveToWorkspace(request, tab, canRead);
}

/**
 * Closes a file's browser tab once the workspace has the file, or opens the workspace in it.
 *
 * @param tabId - The tab.
 * @param fate - What becomes of it.
 */
function settleFileTab(tabId: number, fate: FileTabFate): void {
  if (fate === "close") void chrome.tabs.remove(tabId);
  if (fate === "workspace") void chrome.tabs.update(tabId, { url: chrome.runtime.getURL(WORKSPACE_PAGE) });
}

/**
 * Moves a local file to the workspace as soon as its browser tab is created, such as when the
 * file manager hands the file to the browser, before the browser reads it.
 *
 * @remarks
 * Only Edge and Chrome tell the address, where the extension may see local files, and only
 * there the workspace reads files by their address. A tab that comes back, such as one that is
 * reopened, shows its address already and keeps its file, as after Back.
 *
 * @param tab - The new tab.
 * @param request - The file the tab opens.
 * @param hash - The hash of the tab's address.
 * @returns Whether the file moved.
 */
async function moveNewTab(tab: chrome.tabs.Tab, request: OpenRequest, hash: string): Promise<boolean> {
  const [settings, canRead] = await Promise.all([loadSettings(), canReadFiles()]);
  const cameBack = tab.url !== undefined && tab.url !== "";
  if (!opensInWorkspace(settings.openFilesIn, tab.incognito, hash, cameBack) || !canRead) return false;
  log.debug("Moving {name} to the workspace as its tab is created", { name: request.name, tab: tab.id });
  const fate = await moveToWorkspace(request, tab, true);
  if (tab.id !== undefined) settleFileTab(tab.id, fate);
  return true;
}

chrome.tabs.onCreated.addListener((tab) => {
  const file = tab.pendingUrl === undefined ? undefined : readFileAddress(tab.pendingUrl, FILE_MATCHES);
  if (tab.id === undefined || !file) return;
  const tabId = tab.id;
  const isMoved = moveNewTab(tab, file.request, file.hash).catch((error: unknown) => {
    log.error("Could not move {name} to the workspace {error}", { name: file.request.name, error });
    return false;
  });
  earlyMoves.set(tabId, { url: file.request.url, isMoved });
  void isMoved.then((moved) => {
    if (!moved) earlyMoves.delete(tabId);
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  earlyMoves.delete(tabId);
});

/**
 * Answers a click on the extension's button: shows the page in front if it is a response, or
 * else brings the workspace to the front.
 *
 * @param tab - The browser tab in front.
 */
async function answerClick(tab: chrome.tabs.Tab): Promise<void> {
  log.debug("The button in the toolbar was clicked");
  if (await showResponse(tab)) return;
  if (!(await focusWorkspace())) await openWorkspace();
}

/**
 * Opens the settings page next to a response, to allow its website there.
 *
 * @param site - The website, as the page of the response names it.
 * @param tab - The browser tab of the response.
 */
async function offerSite(site: string, tab: chrome.tabs.Tab): Promise<void> {
  const host = readSite(site);
  if (host === undefined) return;
  const query = new URLSearchParams({ [ALLOW_PARAMETER]: host });
  const url = `${chrome.runtime.getURL("options.html")}?${query.toString()}`;
  await chrome.tabs.create({ url, windowId: tab.windowId, index: tab.index + 1 });
}

chrome.action.onClicked.addListener((tab) => {
  void answerClick(tab);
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
    // A workspace that opened in a file's tab has taken the file
    if (sender.tab?.id !== undefined) earlyMoves.delete(sender.tab.id);
    return undefined;
  }
  const tab = sender.tab;
  if (isMessageLike(message, SHOW_RESPONSE)) {
    if (!tab) return undefined;
    void showResponse(tab).then(sendResponse);
    return true;
  }
  if (isObject(message) && message["type"] === ALLOW_SITE && isString(message["site"])) {
    if (tab) void offerSite(message["site"], tab);
    return undefined;
  }
  const request = readOpenRequest(message);
  if (!request || tab?.id === undefined || tab.incognito) return undefined;
  const tabId = tab.id;
  log.debug("Asked to move {name} to the workspace", { name: request.name, tab: tabId });
  answerOpenRequest(request, tab).then(
    (answer) => {
      // The page hears that the workspace has the file before its tab closes or changes
      sendResponse(answer === NEEDS_TEXT ? NEEDS_TEXT : true);
      if (answer !== NEEDS_TEXT) settleFileTab(tabId, answer);
    },
    (error: unknown) => {
      log.error("Could not move {name} to the workspace {error}", { name: request.name, error });
      sendResponse(false);
    },
  );
  return true;
});

followAllowedSites();

void loadSettings().then((settings) => {
  startLogging({ script: SCRIPT.background, settings, keeping: "store" });
});
