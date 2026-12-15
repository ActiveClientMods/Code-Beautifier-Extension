/**
 * Code Language Beautifier workspace: local files in tabs on one page.
 *
 * @remarks
 * Opened from the extension's button in the browser's toolbar, or by the background script
 * when a file moves here from its own browser tab. It shows the stored tabs and reads their
 * files again, then opens the files that wait in session storage, and those that arrive while
 * it is open. It follows the settings page in whether copies of the files are stored. Only one workspace runs at a time, so two never overwrite each other's tabs: a
 * second one offers to go to the first.
 *
 * @packageDocumentation
 */
import { useLanguage } from "../shared/i18n";
import { m } from "../paraglide/messages";
import { loadSettings, watchSettings } from "../settings/stored-settings";
import { CLASS } from "../view/classes";
import { createButton, createElement } from "../view/dom";
import { applyAccent, applyTheme } from "../view/theme";
import { FileCopies, indexedCopyStore } from "./storage/file-copies";
import { forgetHandles } from "./storage/handle-store";
import {
  FOCUS_WORKSPACE,
  isFocusRequest,
  OPEN_REQUEST_PREFIX,
  readOpenRequest,
  WORKSPACE_STARTED,
} from "../shared/messages";
import { WorkspacePage } from "./page/workspace-page";
import { loadWorkspace, saveWorkspace } from "./storage/workspace-storage";
import { ACTION } from "../view/actions";
import { SCRIPT } from "../log/entry";
import { getLog, startLogging } from "../log/logging";

/** The logger of the workspace's start. */
const log = getLog("workspace");

/** The lock the running workspace holds while its page is open. */
const LOCK = "code-language-beautifier-workspace";

/**
 * Takes the workspace's lock and holds it while the page is open.
 *
 * @remarks
 * It takes the lock only if it is free, without waiting. A reload still gets it: Chromium frees
 * the old page's locks before the new page runs its first script, and so it does when a
 * workspace closes and another opens.
 *
 * @returns Whether this page got it, which it does unless another workspace runs.
 */
function holdLock(): Promise<boolean> {
  return new Promise((resolve) => {
    void navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      // The lock goes when the page closes
      return lock ? new Promise<void>(() => undefined) : undefined;
    });
  });
}

/** Brings this page's browser tab and its window to the front. */
async function focusThisTab(): Promise<void> {
  const tab = await chrome.tabs.getCurrent();
  if (tab?.id === undefined) return;
  await Promise.all([
    chrome.tabs.update(tab.id, { active: true }),
    chrome.windows.update(tab.windowId, { focused: true }),
  ]);
}

/**
 * Creates what a second workspace shows: that the tabs are open elsewhere, with a button that goes there.
 *
 * @returns The element.
 */
function createElsewhereNotice(): HTMLElement {
  const element = createElement("section", CLASS.workspaceEmpty);
  element.append(
    createElement("h2", undefined, m.workspaceElsewhereTitle()),
    createElement("p", undefined, m.workspaceElsewhereHint()),
    createButton({
      label: m.goToWorkspace(),
      action: ACTION.goToWorkspace,
      variant: "outline",
      onClick: () => {
        void chrome.runtime
          .sendMessage(FOCUS_WORKSPACE)
          .then(() => chrome.tabs.getCurrent())
          .then((tab) => (tab?.id === undefined ? undefined : chrome.tabs.remove(tab.id)));
      },
    }),
  );
  return element;
}

/**
 * Opens the files that wait in session storage, and those that arrive later. Each request is
 * removed once it is taken, and taken only once.
 *
 * @param page - The workspace.
 * @returns A promise that settles once the waiting files are taken.
 */
async function takeOpenRequests(page: WorkspacePage): Promise<void> {
  const taken = new Set<string>();
  const take = (items: Record<string, unknown>): void => {
    const keys = Object.keys(items)
      .filter((key) => key.startsWith(OPEN_REQUEST_PREFIX) && !taken.has(key) && items[key] !== undefined)
      .sort();
    if (keys.length === 0) return;
    log.debug("Taking {count} files that wait to open", { count: keys.length });
    for (const key of keys) taken.add(key);
    void chrome.storage.session.remove(keys);
    void page.openRequests(keys.flatMap((key) => readOpenRequest(items[key]) ?? []));
  };
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "session") return;
    take(Object.fromEntries(Object.entries(changes).map(([key, change]) => [key, change.newValue])));
  });
  take(await chrome.storage.session.get(null));
}

/** Shows the workspace, or the note that it runs elsewhere. */
async function start(): Promise<void> {
  const settings = await loadSettings();
  startLogging({ script: SCRIPT.workspace, settings, keeping: "store" });
  useLanguage(settings.language);
  applyTheme(document.documentElement, settings.theme);
  applyAccent(document.documentElement, settings.accent);
  document.title = m.workspaceTitle();
  if (!(await holdLock())) {
    log.info("Another workspace is open, so this one only offers to go there");
    document.body.appendChild(createElsewhereNotice());
    return;
  }
  const copies = new FileCopies(indexedCopyStore, settings.keepFileCopies);
  const page = new WorkspacePage(
    settings,
    (workspace) => {
      // A save that fails is logged where it fails
      saveWorkspace(workspace).catch(() => undefined);
    },
    copies,
  );
  document.body.appendChild(page.element);
  // The page of tabs stays open for long, so it takes a new look at once
  watchSettings(({ keepFileCopies, manyTabs, theme, accent }) => {
    void page.setKeepCopies(keepFileCopies);
    page.setManyTabs(manyTabs);
    applyTheme(document.documentElement, theme);
    applyAccent(document.documentElement, accent);
  });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isFocusRequest(message)) return undefined;
    log.debug("Asked to come to the front");
    // Answers once in front, so a file's tab that closes then never hands the front to another tab
    focusThisTab().then(
      () => {
        sendResponse(true);
      },
      (error: unknown) => {
        log.warning("Could not come to the front {error}", { error });
        sendResponse(true);
      },
    );
    return true;
  });
  const workspace = await loadWorkspace();
  log.info("Restoring {tabs} tabs in {groups} groups", {
    tabs: workspace.tabs.length,
    groups: workspace.groups.length,
    keepFileCopies: settings.keepFileCopies,
  });
  // Copies of tabs closed while no workspace was open, or all of them if copies are off
  await copies.keepOnly(new Set(workspace.tabs.map(({ id }) => id)));
  page.restore(workspace);
  await takeOpenRequests(page);
  void chrome.runtime.sendMessage(WORKSPACE_STARTED).catch(() => undefined);
  const kept = new Set(workspace.tabs.flatMap(({ location }) => (location.kind === "handle" ? [location.key] : [])));
  void forgetHandles((key) => kept.has(key));
}

void start();
