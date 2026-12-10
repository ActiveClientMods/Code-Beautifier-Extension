import { m } from "../paraglide/messages"
import { CLASS } from "../view/classes"
import type { Component } from "../view/component"
import type { MenuPlace } from "../view/components/menu"
import { appendSpan, createButton, createElement } from "../view/dom"
import { createIcon } from "../view/icons"
import { type Tab, tabLabels, type Workspace } from "./state"

/** What a tab shows about its file beyond its name. */
export type TabMark = "loading" | "unreadable" | "needs-permission"

/** What the tab strip asks its owner to do. */
export interface TabStripActions {
  readonly activate: (id: string) => void
  readonly close: (id: string) => void
  /** Moves a tab to a new place among all tabs, as `moveTab` takes it. */
  readonly move: (id: string, index: number) => void
  readonly rename: (id: string, label: string) => void
  readonly openMenu: (id: string, place: MenuPlace) => void
  /** Opens files in new tabs, after a click on +. */
  readonly add: () => void
}

/** The type of the data a dragged tab carries, so other drags are told apart. */
const TAB_DRAG_TYPE = "application/x-xb-tab"

/**
 * Returns the id of the element of a tab.
 *
 * @param id - The tab's id.
 * @returns The element's id.
 */
export const tabElementId = (id: string): string => `xb-tab-${id}`

/**
 * Returns the id of the element that shows a tab's file.
 *
 * @param id - The tab's id.
 * @returns The element's id.
 */
export const tabPanelId = (id: string): string => `xb-panel-${id}`

/**
 * The strip of tabs at the top of the workspace, with a button that opens more files.
 *
 * @remarks
 * It follows the WAI-ARIA tabs pattern: one tab is in the keyboard's way, the arrow keys, Home
 * and End go to other tabs and bring them to the front. Delete closes a tab, F2 renames it,
 * Shift+F10 or the menu key opens its menu, and Ctrl+Shift with an arrow moves it. With the
 * pointer, a middle click closes a tab, a double click renames it, a right click opens its menu
 * and tabs are dragged to another place. Pinned tabs stay in front of the others.
 *
 * It only shows the workspace it is given and tells its owner what the user asked for.
 */
export class TabStrip implements Component {
  readonly element = createElement("div", CLASS.tabStrip)
  readonly #list = createElement("div", CLASS.tabList)
  readonly #actions: TabStripActions
  readonly #elements = new Map<string, HTMLElement>()
  #workspace: Workspace = { tabs: [], groups: [], activeId: null }
  #marks: ReadonlyMap<string, TabMark> = new Map()
  /** The tab being renamed, whose element keeps its input while the strip is drawn again. */
  #renaming: string | null = null
  #dragged: string | null = null

  /**
   * Creates the strip, without tabs until {@link TabStrip.render} is called.
   *
   * @param actions - What to do when the user asks for something.
   */
  constructor(actions: TabStripActions) {
    this.#actions = actions
    this.#list.setAttribute("role", "tablist")
    this.#list.setAttribute("aria-label", m.tabsLabel())
    this.element.append(
      this.#list,
      createButton({
        label: m.openFiles(),
        action: "open-files",
        title: m.openFilesTitle(),
        icon: "plus",
        iconOnly: true,
        onClick: () => {
          actions.add()
        },
      }),
    )
    this.#list.addEventListener("click", (event) => {
      this.#onClick(event)
    })
    this.#list.addEventListener("mousedown", (event) => {
      // A middle click would start scrolling instead of closing
      if (event.button === 1) event.preventDefault()
    })
    this.#list.addEventListener("auxclick", (event) => {
      const id = this.#idAt(event.target)
      if (id && event.button === 1) actions.close(id)
    })
    this.#list.addEventListener("dblclick", (event) => {
      const id = this.#idAt(event.target)
      if (id && !(event.target instanceof HTMLButtonElement)) this.startRename(id)
    })
    this.#list.addEventListener("contextmenu", (event) => {
      const id = this.#idAt(event.target)
      if (!id || this.#renaming === id) return
      event.preventDefault()
      actions.openMenu(id, { x: event.clientX, y: event.clientY })
    })
    this.#list.addEventListener("keydown", (event) => {
      this.#onKeyDown(event)
    })
    this.#listenToDrags()
  }

  /**
   * Shows a workspace: its tabs in order, which one is in front, and the marks of their files.
   *
   * @param workspace - The workspace.
   * @param marks - What each tab shows about its file, by its id.
   */
  render(workspace: Workspace, marks: ReadonlyMap<string, TabMark> = new Map()): void {
    const hadFocus = this.#list.contains(document.activeElement)
    this.#workspace = workspace
    this.#marks = marks
    const labels = tabLabels(workspace.tabs)
    const ids = new Set(workspace.tabs.map(({ id }) => id))
    for (const [id, element] of this.#elements) {
      if (ids.has(id)) continue
      element.remove()
      this.#elements.delete(id)
    }
    if (this.#renaming !== null && !ids.has(this.#renaming)) this.#renaming = null
    workspace.tabs.forEach((tab, index) => {
      const element = this.#elements.get(tab.id) ?? this.#createTab(tab.id)
      if (tab.id !== this.#renaming) this.#fillTab(element, tab, labels.get(tab.id) ?? tab.name)
      const isActive = tab.id === workspace.activeId
      element.setAttribute("aria-selected", String(isActive))
      element.tabIndex = isActive ? 0 : -1
      if (this.#list.children[index] !== element) this.#list.insertBefore(element, this.#list.children[index] ?? null)
    })
    const active = workspace.activeId === null ? undefined : this.#elements.get(workspace.activeId)
    if (hadFocus && !this.#list.contains(document.activeElement)) active?.focus()
  }

  /**
   * Moves the keyboard focus to a tab.
   *
   * @param id - The tab's id.
   */
  focusTab(id: string): void {
    this.#elements.get(id)?.focus()
  }

  /**
   * Lets the user type a new name for a tab, in place of its name. Enter or leaving the field
   * keeps the name, Escape keeps the old one.
   *
   * @param id - The tab's id.
   */
  startRename(id: string): void {
    const element = this.#elements.get(id)
    const tab = this.#workspace.tabs.find((each) => each.id === id)
    const label = element?.querySelector(`.${CLASS.tabLabel}`)
    if (!element || !tab || !label) return
    this.#renaming = id
    element.draggable = false
    const input = createElement("input", CLASS.tabRename)
    input.value = tab.label ?? tab.name
    input.setAttribute("aria-label", m.renameTab())
    input.spellcheck = false
    label.replaceWith(input)
    let isDone = false
    const finish = (keep: boolean): void => {
      if (isDone) return
      isDone = true
      this.#renaming = null
      if (keep) this.#actions.rename(id, input.value)
      this.render(this.#workspace, this.#marks)
      this.focusTab(id)
    }
    input.addEventListener("keydown", (event) => {
      event.stopPropagation()
      if (event.key === "Enter") finish(true)
      else if (event.key === "Escape") finish(false)
    })
    input.addEventListener("blur", () => {
      finish(true)
    })
    for (const type of ["click", "dblclick", "mousedown"]) {
      input.addEventListener(type, (event) => {
        event.stopPropagation()
      })
    }
    input.focus()
    input.select()
  }

  /**
   * Creates the element of a tab.
   *
   * @param id - The tab's id.
   * @returns The element, which {@link TabStrip.render} fills.
   */
  #createTab(id: string): HTMLElement {
    const element = createElement("div", CLASS.tab)
    element.id = tabElementId(id)
    element.dataset["tabId"] = id
    element.setAttribute("role", "tab")
    element.setAttribute("aria-controls", tabPanelId(id))
    this.#elements.set(id, element)
    return element
  }

  /**
   * Fills the element of a tab with its name, its pin, its mark and its buttons.
   *
   * @param element - The element.
   * @param tab - The tab.
   * @param label - The name it shows.
   */
  #fillTab(element: HTMLElement, tab: Tab, label: string): void {
    const mark = this.#marks.get(tab.id)
    element.draggable = true
    element.dataset["pinned"] = String(tab.pinned)
    if (mark) element.dataset["mark"] = mark
    else delete element.dataset["mark"]
    element.title = tabTitle(tab, mark)
    element.replaceChildren()
    if (tab.pinned) element.appendChild(createIcon("pin"))
    appendSpan(element, label, CLASS.tabLabel)
    if (mark && mark !== "loading") element.appendChild(createElement("span", CLASS.tabMark)).ariaHidden = "true"
    element.appendChild(this.#createTabButton(m.tabMenu(), "tab-menu", "ellipsis", CLASS.tabMore))
    if (!tab.pinned) element.appendChild(this.#createTabButton(m.closeTabTitle(), "close-tab", "close", CLASS.tabClose))
  }

  /**
   * Creates a small button of a tab, which only the pointer uses. The keyboard has the tab's keys instead.
   *
   * @param title - What it does.
   * @param action - Names the button in its `data-action` attribute.
   * @param icon - Its icon.
   * @param className - Its class.
   * @returns The button.
   */
  #createTabButton(title: string, action: string, icon: "close" | "ellipsis", className: string): HTMLButtonElement {
    const button = createButton({ label: title, action, icon, iconOnly: true })
    button.classList.add(className)
    button.tabIndex = -1
    button.ariaHidden = "true"
    return button
  }

  /**
   * Returns the tab of an element in the strip.
   *
   * @param target - The element, or something in it.
   * @returns The tab's id, or undefined outside the tabs.
   */
  #idAt(target: EventTarget | null): string | undefined {
    const element = target instanceof Element ? target.closest<HTMLElement>(`.${CLASS.tab}`) : null
    return element?.dataset["tabId"]
  }

  /**
   * Closes a tab, opens its menu or brings it to the front, by where it was clicked.
   *
   * @param event - The click.
   */
  #onClick(event: MouseEvent): void {
    const id = this.#idAt(event.target)
    if (!id || this.#renaming === id) return
    const button = event.target instanceof Element ? event.target.closest(`.${CLASS.button}`) : null
    if (button?.classList.contains(CLASS.tabClose)) this.#actions.close(id)
    else if (button?.classList.contains(CLASS.tabMore)) this.#actions.openMenu(id, button)
    else this.#actions.activate(id)
  }

  /**
   * Handles the keys of the focused tab.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    const id = this.#idAt(event.target)
    const tabs = this.#workspace.tabs
    const index = tabs.findIndex((tab) => tab.id === id)
    if (!id || index < 0) return
    const isMove = event.ctrlKey && event.shiftKey
    const step: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 }
    const direction = step[event.key]
    let target: string | undefined
    if (direction !== undefined && isMove) {
      event.preventDefault()
      this.#actions.move(id, index + direction)
      this.focusTab(id)
      return
    }
    if (direction !== undefined) target = tabs[(index + direction + tabs.length) % tabs.length]?.id
    else if (event.key === "Home") target = tabs[0]?.id
    else if (event.key === "End") target = tabs.at(-1)?.id
    else if (event.key === "Delete") this.#actions.close(id)
    else if (event.key === "F2") this.startRename(id)
    else if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      const element = this.#elements.get(id)
      if (element) this.#actions.openMenu(id, element)
    } else if (event.key === "Enter" || event.key === " ") this.#actions.activate(id)
    else return
    event.preventDefault()
    if (target === undefined) return
    this.#actions.activate(target)
    this.focusTab(target)
  }

  /** Lets tabs be dragged to another place, showing where they would go. */
  #listenToDrags(): void {
    this.#list.addEventListener("dragstart", (event) => {
      const id = this.#idAt(event.target)
      if (!id || !event.dataTransfer) return
      this.#dragged = id
      event.dataTransfer.setData(TAB_DRAG_TYPE, id)
      event.dataTransfer.effectAllowed = "move"
      this.#elements.get(id)?.classList.add(CLASS.tabDragged)
    })
    this.#list.addEventListener("dragover", (event) => {
      if (!event.dataTransfer?.types.includes(TAB_DRAG_TYPE)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "move"
      this.#showDropAt(this.#dropIndex(event.clientX))
    })
    this.#list.addEventListener("dragleave", (event) => {
      if (!(event.relatedTarget instanceof Node && this.#list.contains(event.relatedTarget))) this.#showDropAt(null)
    })
    this.#list.addEventListener("drop", (event) => {
      if (!event.dataTransfer?.types.includes(TAB_DRAG_TYPE)) return
      event.preventDefault()
      event.stopPropagation()
      const id = this.#dragged
      const from = this.#workspace.tabs.findIndex((tab) => tab.id === id)
      const target = this.#dropIndex(event.clientX)
      this.#showDropAt(null)
      if (id && from >= 0) this.#actions.move(id, from < target ? target - 1 : target)
    })
    this.#list.addEventListener("dragend", () => {
      if (this.#dragged) this.#elements.get(this.#dragged)?.classList.remove(CLASS.tabDragged)
      this.#dragged = null
      this.#showDropAt(null)
    })
  }

  /**
   * Returns where a dragged tab would go: before the first tab whose middle is right of the pointer.
   *
   * @param x - The pointer's distance from the left of the window.
   * @returns The place among the tabs, from 0 to their number.
   */
  #dropIndex(x: number): number {
    const index = this.#workspace.tabs.findIndex(({ id }) => {
      const box = this.#elements.get(id)?.getBoundingClientRect()
      return box !== undefined && x < box.left + box.width / 2
    })
    return index < 0 ? this.#workspace.tabs.length : index
  }

  /**
   * Shows where a dragged tab would go, with a line before or after a tab.
   *
   * @param index - The place among the tabs, or null to show nothing.
   */
  #showDropAt(index: number | null): void {
    const tabs = this.#workspace.tabs
    tabs.forEach(({ id }, place) => {
      const element = this.#elements.get(id)
      element?.classList.toggle(CLASS.dropBefore, index === place)
      element?.classList.toggle(CLASS.dropAfter, index === tabs.length && place === tabs.length - 1)
    })
  }
}

/**
 * Returns the tooltip of a tab: where its file is, and why it can't be read.
 *
 * @param tab - The tab.
 * @param mark - What it shows about its file.
 * @returns The tooltip.
 */
function tabTitle(tab: Tab, mark: TabMark | undefined): string {
  const lines = [tab.label ?? tab.name]
  const { location } = tab
  if (location.kind === "url") lines.push(pathOf(location.url))
  else if (location.kind === "handle") lines.push(m.fileFromComputer())
  else lines.push(m.keptForSession())
  if (tab.pinned) lines.push(m.pinnedTab())
  if (mark === "unreadable") lines.push(m.fileUnreadableTitle({ name: tab.name }))
  if (mark === "needs-permission") lines.push(m.fileNeedsPermissionTitle({ name: tab.name }))
  return lines.join("\n")
}

/**
 * Returns the path of a local file as the system writes it, such as `C:/data/a.xml`.
 *
 * @param url - The file's address.
 * @returns The path, or the address if it is not a local file's.
 */
function pathOf(url: string): string {
  try {
    const { protocol, pathname } = new URL(url)
    if (protocol !== "file:") return url
    const path = decodeURIComponent(pathname)
    return /^\/[A-Za-z]:\//.test(path) ? path.slice(1) : path
  } catch {
    return url
  }
}
