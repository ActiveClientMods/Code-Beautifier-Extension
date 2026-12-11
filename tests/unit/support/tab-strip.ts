/**
 * Helpers the tests of the tab strip share: a strip on the page whose requests are recorded,
 * tabs of files, and key presses.
 *
 * @packageDocumentation
 */
import { afterAll, afterEach, beforeAll } from "bun:test"
import { useLanguage } from "../../../src/shared/i18n.ts"
import type { Tab, Workspace } from "../../../src/workspace/state/workspace.ts"
import type { TabMark } from "../../../src/workspace/tab-strip/tab-elements.ts"
import { TabStrip, type TabStripActions } from "../../../src/workspace/tab-strip/tab-strip.ts"

/** What the strip asked for, in order, such as `activate b` or `move b 0`. */
export const asked: string[] = []

/** Records every request of the strip. */
export const actions: TabStripActions = {
  activate: (id) => asked.push(`activate ${id}`),
  close: (id) => asked.push(`close ${id}`),
  move: (id, index) => asked.push(`move ${id} ${String(index)}`),
  rename: (id, label) => asked.push(`rename ${id} ${label}`),
  openMenu: (id, place) =>
    asked.push(`menu ${id} ${place instanceof Element ? "element" : `${String(place.x)},${String(place.y)}`}`),
  add: () => asked.push("add"),
  toggleGroup: (id) => asked.push(`toggle ${id}`),
  renameGroup: (id, name) => asked.push(`rename group ${id} ${name}`),
  openGroupMenu: (id, place) =>
    asked.push(`group menu ${id} ${place instanceof Element ? "element" : `${String(place.x)},${String(place.y)}`}`),
  addToGroup: (tabId, groupId) => asked.push(`add ${tabId} to ${groupId}`),
  moveGroup: (id, index) => asked.push(`move group ${id} ${String(index)}`),
}

/**
 * Makes a tab of a file in `C:\data`.
 *
 * @param id - The tab's id, which is also the file's name without `.xml`.
 * @param changes - What differs from that.
 * @returns The tab.
 */
export const tab = (id: string, changes: Partial<Tab> = {}): Tab => ({
  id,
  name: `${id}.xml`,
  location: { kind: "url", url: `file:///C:/data/${id}.xml` },
  pinned: false,
  ...changes,
})

/**
 * Draws a strip on the page.
 *
 * @param workspace - The workspace it shows.
 * @param marks - The marks of the tabs.
 * @returns The strip.
 */
export function stripOf(workspace: Workspace, marks: ReadonlyMap<string, TabMark> = new Map()): TabStrip {
  const strip = new TabStrip(actions)
  document.body.appendChild(strip.element)
  strip.render(workspace, marks)
  return strip
}

/**
 * Returns the element of a tab.
 *
 * @param id - The tab's id.
 * @returns The element.
 * @throws When the strip has no such tab.
 */
export function tabElement(id: string): HTMLElement {
  const element = document.getElementById(`xb-tab-${id}`)
  if (!element) throw new Error(`No tab ${id}`)
  return element
}

/**
 * Presses a key on an element.
 *
 * @param target - Where the key is pressed.
 * @param key - The key.
 * @param modifiers - The keys held with it.
 * @returns Whether the strip handled it.
 */
export function press(target: Element, key: string, modifiers: KeyboardEventInit = {}): boolean {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

/** A pinned tab and two others, the first of them in front. */
export const THREE: Workspace = { tabs: [tab("p", { pinned: true }), tab("a"), tab("b")], groups: [], activeId: "a" }

/**
 * Runs the tests of a file in English, and clears the page and what the strip asked for after each test.
 */
export function useTabStripPage(): void {
  beforeAll(() => {
    useLanguage("en")
  })

  afterEach(() => {
    asked.length = 0
    document.body.replaceChildren()
  })

  afterAll(() => {
    useLanguage("auto")
  })
}
