/**
 * Code Language Beautifier background script.
 *
 * @remarks
 * It only listens to the extension's button in the browser's toolbar, which brings the
 * workspace to the front, or opens it when it is not open. It reads no files and makes no
 * network requests.
 *
 * @packageDocumentation
 */
import { FOCUS_WORKSPACE, WORKSPACE_PAGE } from "./workspace/messages"

/** Brings the open workspace to the front, or opens it in a new browser tab. */
async function showWorkspace(): Promise<void> {
  const answer = await chrome.runtime.sendMessage(FOCUS_WORKSPACE).catch(() => false)
  if (answer !== true) await chrome.tabs.create({ url: chrome.runtime.getURL(WORKSPACE_PAGE) })
}

chrome.action.onClicked.addListener(() => {
  void showWorkspace()
})
