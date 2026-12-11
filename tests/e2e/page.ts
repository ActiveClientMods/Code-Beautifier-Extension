/**
 * Helpers that act on the pages of the browser: selectors, buttons, the clipboard and waiting.
 *
 * @packageDocumentation
 */
import type { Page } from "puppeteer-core"
import { CLASS } from "../../src/view/classes.ts"

/** A CSS selector for every class name of the view, such as `SELECTOR.tree` for `.xb-tree`. */
export const SELECTOR = Object.fromEntries(Object.entries(CLASS).map(([key, name]) => [key, `.${name}`])) as {
  [K in keyof typeof CLASS]: `.${(typeof CLASS)[K]}`
}

/**
 * Waits for a while.
 *
 * @param ms - How long, in milliseconds.
 * @returns A promise that resolves after that time.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Clicks the button with the given `data-action`.
 *
 * @param page - The page.
 * @param action - The button's action, such as `expand-all`.
 * @returns Whether the button was found and clicked.
 */
export function clickAction(page: Page, action: string): Promise<boolean> {
  return page.evaluate((action) => {
    const button = document.querySelector<HTMLElement>(`[data-action="${action}"]`)
    button?.click()
    return button !== null
  }, action)
}

/**
 * Counts the elements that match a selector and are shown.
 *
 * @param page - The page.
 * @param selector - Which elements to count.
 * @returns How many are shown.
 */
export function countVisible(page: Page, selector: string): Promise<number> {
  return page.evaluate(
    (selector) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((element) => element.offsetParent !== null)
        .length,
    selector,
  )
}

/**
 * Reads the clipboard of the page.
 *
 * @remarks
 * Firefox refuses to read while a copy is still writing, so a refused read is tried again for
 * up to three seconds.
 *
 * @param page - The page.
 * @returns The text on the clipboard.
 */
export async function readClipboard(page: Page): Promise<string> {
  for (let waited = 0; ; waited += 50) {
    try {
      return await page.evaluate(() => navigator.clipboard.readText())
    } catch (error) {
      if (waited >= 3000) throw error
      await sleep(50)
    }
  }
}

/**
 * Clicks a copy button and waits until the copied text is on the clipboard, so a slow copy
 * never reads what an earlier test left there.
 *
 * @param page - The page.
 * @param action - The button's action. Copy in the toolbar by default.
 * @returns The copied text, or an empty string if nothing arrived within three seconds.
 */
export async function copyToClipboard(page: Page, action = "copy"): Promise<string> {
  await page.bringToFront()
  await page.evaluate(() => navigator.clipboard.writeText(""))
  await clickAction(page, action)
  for (let waited = 0; waited < 3000; waited += 50) {
    const text = await readClipboard(page)
    if (text) return text
    await sleep(50)
  }
  return ""
}
