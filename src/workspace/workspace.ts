/**
 * Code Language Beautifier workspace: local files in tabs on one page.
 *
 * @remarks
 * Opened from the extension's button in the browser's toolbar. It shows the stored tabs and
 * reads their files again. Only one workspace runs at a time, so two never overwrite each
 * other's tabs: a second one offers to go to the first.
 *
 * @packageDocumentation
 */
import { useLanguage } from "../i18n"
import { m } from "../paraglide/messages"
import { loadSettings } from "../stored-settings"
import { CLASS } from "../view/classes"
import { createButton, createElement } from "../view/dom"
import { applyTheme } from "../view/theme"
import { forgetHandles } from "./handle-store"
import { FOCUS_WORKSPACE, isFocusRequest } from "./messages"
import { WorkspacePage } from "./workspace-page"
import { loadWorkspace, saveWorkspace } from "./workspace-storage"

/** The lock the running workspace holds while its page is open. */
const LOCK = "code-language-beautifier-workspace"

/**
 * Takes the workspace's lock and holds it while the page is open.
 *
 * @returns Whether this page got it, which it does unless another workspace runs.
 */
function holdLock(): Promise<boolean> {
  return new Promise((resolve) => {
    void navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
      resolve(lock !== null)
      // The lock goes when the page closes
      return lock ? new Promise<void>(() => undefined) : undefined
    })
  })
}

/** Brings this page's browser tab and its window to the front. */
async function focusThisTab(): Promise<void> {
  const tab = await chrome.tabs.getCurrent()
  if (tab?.id === undefined) return
  await chrome.tabs.update(tab.id, { active: true })
  await chrome.windows.update(tab.windowId, { focused: true })
}

/**
 * Creates what a second workspace shows: that the tabs are open elsewhere, with a button that goes there.
 *
 * @returns The element.
 */
function createElsewhereNotice(): HTMLElement {
  const element = createElement("section", CLASS.workspaceEmpty)
  element.append(
    createElement("h2", undefined, m.workspaceElsewhereTitle()),
    createElement("p", undefined, m.workspaceElsewhereHint()),
    createButton({
      label: m.goToWorkspace(),
      action: "go-to-workspace",
      variant: "outline",
      onClick: () => {
        void chrome.runtime
          .sendMessage(FOCUS_WORKSPACE)
          .then(() => chrome.tabs.getCurrent())
          .then((tab) => (tab?.id === undefined ? undefined : chrome.tabs.remove(tab.id)))
      },
    }),
  )
  return element
}

/** Shows the workspace, or the note that it runs elsewhere. */
async function start(): Promise<void> {
  const settings = await loadSettings()
  useLanguage(settings.language)
  applyTheme(document.documentElement, settings.theme)
  document.title = m.workspaceTitle()
  if (!(await holdLock())) {
    document.body.appendChild(createElsewhereNotice())
    return
  }
  const page = new WorkspacePage(settings, (workspace) => {
    void saveWorkspace(workspace)
  })
  document.body.appendChild(page.element)
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isFocusRequest(message)) return undefined
    void focusThisTab()
    sendResponse(true)
    return undefined
  })
  const workspace = await loadWorkspace()
  page.restore(workspace)
  const kept = new Set(workspace.tabs.flatMap(({ location }) => (location.kind === "handle" ? [location.key] : [])))
  void forgetHandles((key) => kept.has(key))
}

void start()
