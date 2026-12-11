import { m } from "../../paraglide/messages"
import type { ManyTabs } from "../../settings/settings"
import { CLASS } from "../../view/classes"
import type { Component } from "../../view/component"
import type { MenuPlace } from "../../view/components/menu"
import { appendSpan, createButton, createElement } from "../../view/dom"
import { createIcon } from "../../view/icons"
import { tabLabels } from "../state/labels"
import {
  comparisonOf,
  EMPTY_WORKSPACE,
  groupById,
  type Tab,
  type TabGroup,
  tabsOfGroup,
  type Workspace,
} from "../state/workspace"

/** What a tab shows about its file beyond its name. */
export type TabMark = "loading" | "unreadable" | "needs-permission" | "stored-copy"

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
  /** Collapses a group to its chip, or opens it again. */
  readonly toggleGroup: (groupId: string) => void
  readonly renameGroup: (groupId: string, name: string) => void
  readonly openGroupMenu: (groupId: string, place: MenuPlace) => void
  /** Adds a tab to a group, after it was dropped on the group's chip. */
  readonly addToGroup: (tabId: string, groupId: string) => void
  /** Moves a group to a new place among all tabs, as `moveGroup` takes it. */
  readonly moveGroup: (groupId: string, index: number) => void
}

/** The type of the data a dragged tab or group carries, so other drags are told apart. */
const TAB_DRAG_TYPE = "application/x-xb-tab"

/** What is being dragged: a tab, or a group with its tabs. */
interface Dragged {
  readonly kind: "tab" | "group"
  readonly id: string
}

/** Where a dragged tab would go, and the tab whose side shows it with a line. */
interface DropPlace {
  /** The place among the tabs, from 0 to their number. */
  readonly index: number
  readonly line: { readonly id: string; readonly side: "before" | "after" } | null
}

/** How far one line of the mouse wheel moves the tabs, in pixels. */
const WHEEL_LINE = 40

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
 * The first tab of a group carries the group's chip, which the pointer clicks to collapse the
 * group, right-clicks for its menu and drags to move it. A tab dropped on a chip joins its group. A collapsed group shows only that tab, with just the chip:
 * the arrow keys stop there without bringing it to the front, Enter opens the group, and the
 * other keys act on the group. Every tab of a group names it to screen readers.
 *
 * It only shows the workspace it is given and tells its owner what the user asked for.
 */
export class TabStrip implements Component {
  readonly element = createElement("div", CLASS.tabStrip)
  readonly #list = createElement("div", CLASS.tabList)
  readonly #actions: TabStripActions
  readonly #elements = new Map<string, HTMLElement>()
  #workspace: Workspace = EMPTY_WORKSPACE
  #marks: ReadonlyMap<string, TabMark> = new Map()
  /** The tab being renamed, whose element keeps its input while the strip is drawn again. */
  #renaming: string | null = null
  /** The group being renamed, whose first tab keeps its input while the strip is drawn again. */
  #renamingGroup: string | null = null
  #dragged: Dragged | null = null
  /** The tab last brought into view, so the row only moves when another one comes to the front. */
  #revealedId: string | null = null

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
      if (id && event.button === 1 && this.#groupAt(event.target) === undefined) actions.close(id)
    })
    this.#list.addEventListener("dblclick", (event) => {
      const id = this.#idAt(event.target)
      const isTab = this.#groupAt(event.target) === undefined && !(event.target instanceof HTMLButtonElement)
      if (id && isTab) this.startRename(id)
    })
    this.#list.addEventListener("contextmenu", (event) => {
      const id = this.#idAt(event.target)
      if (!id || this.#renaming === id) return
      event.preventDefault()
      const group = this.#groupAt(event.target)
      const place = { x: event.clientX, y: event.clientY }
      if (group === undefined) actions.openMenu(id, place)
      else actions.openGroupMenu(group, place)
    })
    this.#list.addEventListener("keydown", (event) => {
      this.#onKeyDown(event)
    })
    this.#list.addEventListener(
      "wheel",
      (event) => {
        this.#onWheel(event)
      },
      { passive: false },
    )
    this.#listenToDrags()
  }

  /**
   * Shows a workspace: its tabs in order, their groups, which one is in front, and the marks of their files.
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
    if (this.#renamingGroup !== null && !groupById(workspace, this.#renamingGroup)) this.#renamingGroup = null
    workspace.tabs.forEach((tab, index) => {
      const element = this.#elements.get(tab.id) ?? this.#createTab(tab.id)
      const group = tab.groupId === undefined ? undefined : groupById(workspace, tab.groupId)
      const isHeader = group !== undefined && workspace.tabs[index - 1]?.groupId !== group.id
      const isEditing = tab.id === this.#renaming || (isHeader && group.id === this.#renamingGroup)
      if (!isEditing) this.#fillTab(element, tab, labels.get(tab.id) ?? tab.name, isHeader ? group : undefined)
      this.#showGroup(element, group, isHeader)
      const isActive = tab.id === workspace.activeId
      element.setAttribute("aria-selected", String(isActive))
      element.tabIndex = isActive ? 0 : -1
      if (this.#list.children[index] !== element) this.#list.insertBefore(element, this.#list.children[index] ?? null)
    })
    const active = workspace.activeId === null ? undefined : this.#elements.get(workspace.activeId)
    if (hadFocus && !this.#list.contains(document.activeElement)) active?.focus()
    if (workspace.activeId !== this.#revealedId) this.#reveal()
  }

  /**
   * Sets what the tabs do when they don't fit in one row, and brings the tab in front into view.
   *
   * @param mode - Shrink, scroll or wrap.
   */
  setManyTabs(mode: ManyTabs): void {
    this.element.dataset["manyTabs"] = mode
    this.#reveal()
  }

  /**
   * Scrolls the row of tabs so the tab in front is in view. A strip that isn't on the page yet tries again at the next drawing.
   */
  #reveal(): void {
    const id = this.#workspace.activeId
    const element = id === null ? undefined : this.#elements.get(id)
    if (!this.#list.isConnected) return
    this.#revealedId = id
    if (!element || element.hidden) return
    const box = element.getBoundingClientRect()
    const view = this.#list.getBoundingClientRect()
    if (box.left < view.left) this.#list.scrollLeft -= view.left - box.left
    else if (box.right > view.right) this.#list.scrollLeft += Math.min(box.right - view.right, box.left - view.left)
  }

  /**
   * Lets the mouse wheel scroll a row of tabs that doesn't fit, which the browser only scrolls up and down.
   *
   * @param event - The turn of the wheel.
   */
  #onWheel(event: WheelEvent): void {
    const list = this.#list
    // Zooming, scrolling sideways with Shift or a touchpad, and a row that fits are left to the browser
    if (event.ctrlKey || event.shiftKey || event.deltaX !== 0 || event.deltaY === 0) return
    if (list.scrollWidth <= list.clientWidth) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? WHEEL_LINE : event.deltaMode === 2 ? list.clientWidth : 1
    list.scrollLeft += event.deltaY * unit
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
    this.#editInPlace(element, label, tab.label ?? tab.name, m.renameTab(), (value) => {
      this.#renaming = null
      if (value !== null) this.#actions.rename(id, value)
    })
  }

  /**
   * Lets the user type a new name for a group, in place of its chip. Enter or leaving the field
   * keeps the name, Escape keeps the old one.
   *
   * @param groupId - The group's id.
   */
  startGroupRename(groupId: string): void {
    const group = groupById(this.#workspace, groupId)
    const first = tabsOfGroup(this.#workspace, groupId)[0]
    const element = first && this.#elements.get(first.id)
    const chip = element?.querySelector(`.${CLASS.groupChip}`)
    if (!group || !element || !chip) return
    this.#renamingGroup = groupId
    this.#editInPlace(element, chip, group.name, m.renameGroup(), (value) => {
      this.#renamingGroup = null
      if (value !== null) this.#actions.renameGroup(groupId, value)
    })
  }

  /**
   * Puts a field in place of a part of a tab, for a new name.
   *
   * @param element - The tab's element, which gets the focus back afterwards.
   * @param replaced - The part the field takes the place of.
   * @param value - What the field starts with.
   * @param label - What the field is called, for screen readers.
   * @param onDone - Called once with the new name, or null if the old one is kept.
   */
  #editInPlace(
    element: HTMLElement,
    replaced: Element,
    value: string,
    label: string,
    onDone: (value: string | null) => void,
  ): void {
    element.draggable = false
    const input = createElement("input", CLASS.tabRename)
    input.value = value
    input.setAttribute("aria-label", label)
    input.spellcheck = false
    replaced.replaceWith(input)
    let isDone = false
    const finish = (keep: boolean): void => {
      if (isDone) return
      isDone = true
      onDone(keep ? input.value : null)
      this.render(this.#workspace, this.#marks)
      element.focus()
    }
    input.addEventListener("keydown", (event) => {
      event.stopPropagation()
      if (event.key === "Enter") finish(true)
      else if (event.key === "Escape") finish(false)
    })
    input.addEventListener("blur", () => {
      finish(true)
    })
    for (const type of ["click", "dblclick", "mousedown", "contextmenu"]) {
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
   * Fills the element of a tab with its group's chip, its name, its pin, its mark and its
   * buttons. The first tab of a collapsed group shows only the chip.
   *
   * @param element - The element.
   * @param tab - The tab.
   * @param label - The name it shows.
   * @param chipOf - The group whose chip the tab carries, if it is a group's first tab.
   */
  #fillTab(element: HTMLElement, tab: Tab, label: string, chipOf: TabGroup | undefined): void {
    const mark = this.#marks.get(tab.id)
    element.draggable = true
    element.dataset["pinned"] = String(tab.pinned)
    if (mark) element.dataset["mark"] = mark
    else delete element.dataset["mark"]
    const group = tab.groupId === undefined ? undefined : groupById(this.#workspace, tab.groupId)
    element.title = chipOf?.collapsed ? m.groupChipTitle({ group: chipOf.name }) : tabTitle(tab, mark, group)
    element.replaceChildren()
    if (chipOf) element.appendChild(this.#createChip(chipOf))
    if (chipOf?.collapsed) return
    if (tab.pinned) element.appendChild(createIcon("pin"))
    if (comparisonOf(tab)) element.appendChild(createIcon("compare"))
    appendSpan(element, label, CLASS.tabLabel)
    if (mark && mark !== "loading") element.appendChild(createElement("span", CLASS.tabMark)).ariaHidden = "true"
    element.appendChild(this.#createTabButton(m.tabMenu(), "tab-menu", "ellipsis", CLASS.tabMore))
    if (!tab.pinned) element.appendChild(this.#createTabButton(m.closeTabTitle(), "close-tab", "close", CLASS.tabClose))
  }

  /**
   * Shows which group a tab is in: by its colour, by what screen readers hear, and, in a
   * collapsed group, by hiding it unless it is the group's first tab.
   *
   * @param element - The tab's element.
   * @param group - The tab's group, if any.
   * @param isHeader - Whether the tab is its group's first tab, which carries the chip.
   */
  #showGroup(element: HTMLElement, group: TabGroup | undefined, isHeader: boolean): void {
    const isCollapsedHeader = isHeader && group?.collapsed === true
    element.hidden = group?.collapsed === true && !isHeader
    if (group) {
      element.dataset["groupId"] = group.id
      element.dataset["color"] = group.color
      element.setAttribute("aria-description", m.inGroup({ group: group.name }))
    } else {
      delete element.dataset["groupId"]
      delete element.dataset["color"]
      element.removeAttribute("aria-description")
    }
    if (isCollapsedHeader) {
      const count = tabsOfGroup(this.#workspace, group.id).length
      element.dataset["collapsed"] = "true"
      element.setAttribute("aria-expanded", "false")
      element.setAttribute("aria-label", m.collapsedGroup({ group: group.name, count }))
    } else {
      delete element.dataset["collapsed"]
      element.removeAttribute("aria-expanded")
      element.removeAttribute("aria-label")
    }
  }

  /**
   * Creates the chip of a group, which only the pointer uses. The keyboard has the keys and the menu of its tabs instead.
   *
   * @param group - The group.
   * @returns The chip.
   */
  #createChip(group: TabGroup): HTMLElement {
    const chip = createElement("span", CLASS.groupChip)
    chip.dataset["groupId"] = group.id
    chip.dataset["color"] = group.color
    chip.draggable = true
    chip.ariaHidden = "true"
    chip.title = m.groupChipTitle({ group: group.name })
    appendSpan(chip, group.name)
    if (group.collapsed) appendSpan(chip, String(tabsOfGroup(this.#workspace, group.id).length))
    return chip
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
   * Returns the group whose chip an element is, or is in: a chip, or a collapsed group's tab.
   *
   * @param target - The element, or something in it.
   * @returns The group's id, or undefined elsewhere.
   */
  #groupAt(target: EventTarget | null): string | undefined {
    if (!(target instanceof Element)) return undefined
    const chip = target.closest<HTMLElement>(`.${CLASS.groupChip}`)
    if (chip) return chip.dataset["groupId"]
    const tab = target.closest<HTMLElement>(`.${CLASS.tab}`)
    return tab?.dataset["collapsed"] === "true" ? tab.dataset["groupId"] : undefined
  }

  /**
   * Collapses or opens a group, closes a tab, opens its menu or brings it to the front, by where it was clicked.
   *
   * @param event - The click.
   */
  #onClick(event: MouseEvent): void {
    const id = this.#idAt(event.target)
    if (!id || this.#renaming === id) return
    const group = this.#groupAt(event.target)
    if (group !== undefined) {
      // The second click of a double click would undo the first, and the tab in front would have changed
      if (event.detail < 2) this.#actions.toggleGroup(group)
      return
    }
    const button = event.target instanceof Element ? event.target.closest(`.${CLASS.button}`) : null
    if (button?.classList.contains(CLASS.tabClose)) this.#actions.close(id)
    else if (button?.classList.contains(CLASS.tabMore)) this.#actions.openMenu(id, button)
    else this.#actions.activate(id)
  }

  /**
   * Handles the keys of the focused tab, or of the group whose chip it shows.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    const id = this.#idAt(event.target)
    const element = id === undefined ? undefined : this.#elements.get(id)
    const index = this.#workspace.tabs.findIndex((tab) => tab.id === id)
    if (!id || !element || index < 0) return
    const group = element.dataset["collapsed"] === "true" ? element.dataset["groupId"] : undefined
    const stops = this.#workspace.tabs.filter((tab) => !this.#elements.get(tab.id)?.hidden).map((tab) => tab.id)
    const step: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 }
    const direction = step[event.key]
    let target: string | undefined
    if (direction !== undefined && event.ctrlKey && event.shiftKey) {
      event.preventDefault()
      if (group === undefined) this.#actions.move(id, index + direction)
      else this.#actions.moveGroup(group, index + direction)
      this.focusTab(id)
      return
    }
    const position = stops.indexOf(id)
    if (direction !== undefined) target = stops[(position + direction + stops.length) % stops.length]
    else if (event.key === "Home") target = stops[0]
    else if (event.key === "End") target = stops.at(-1)
    else if (event.key === "Delete" && group === undefined) this.#actions.close(id)
    else if (event.key === "F2") {
      if (group === undefined) this.startRename(id)
      else this.startGroupRename(group)
    } else if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      if (group === undefined) this.#actions.openMenu(id, element)
      else this.#actions.openGroupMenu(group, element)
    } else if (event.key === "Enter" || event.key === " ") {
      if (group === undefined) this.#actions.activate(id)
      else this.#actions.toggleGroup(group)
    } else return
    event.preventDefault()
    if (target === undefined) return
    if (this.#elements.get(target)?.dataset["collapsed"] !== "true") this.#actions.activate(target)
    this.focusTab(target)
  }

  /** Lets tabs and groups be dragged to another place, and tabs onto a group's chip, showing where they would go. */
  #listenToDrags(): void {
    this.#list.addEventListener("dragstart", (event) => {
      const id = this.#idAt(event.target)
      if (!id || !event.dataTransfer) return
      const group = this.#groupAt(event.target)
      this.#dragged = group === undefined ? { kind: "tab", id } : { kind: "group", id: group }
      event.dataTransfer.setData(TAB_DRAG_TYPE, this.#dragged.id)
      event.dataTransfer.effectAllowed = "move"
      for (const element of this.#draggedElements()) element.classList.add(CLASS.tabDragged)
    })
    this.#list.addEventListener("dragover", (event) => {
      if (!event.dataTransfer?.types.includes(TAB_DRAG_TYPE)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "move"
      const into = this.#dropGroup(event.target)
      this.#showDropInto(into)
      this.#showDropAt(into === undefined ? this.#dropAt(event.clientX, event.clientY).line : null)
    })
    this.#list.addEventListener("dragleave", (event) => {
      if (event.relatedTarget instanceof Node && this.#list.contains(event.relatedTarget)) return
      this.#showDropAt(null)
      this.#showDropInto(undefined)
    })
    this.#list.addEventListener("drop", (event) => {
      if (!event.dataTransfer?.types.includes(TAB_DRAG_TYPE)) return
      event.preventDefault()
      event.stopPropagation()
      const into = this.#dropGroup(event.target)
      const target = this.#dropAt(event.clientX, event.clientY).index
      this.#showDropAt(null)
      this.#showDropInto(undefined)
      const dragged = this.#dragged
      if (!dragged) return
      if (dragged.kind === "tab" && into !== undefined) this.#actions.addToGroup(dragged.id, into)
      else if (dragged.kind === "tab") this.#moveTabTo(dragged.id, target)
      else this.#moveGroupTo(dragged.id, target)
    })
    this.#list.addEventListener("dragend", () => {
      for (const element of this.#draggedElements()) element.classList.remove(CLASS.tabDragged)
      this.#dragged = null
      this.#showDropAt(null)
      this.#showDropInto(undefined)
    })
  }

  /**
   * Returns the elements of what is being dragged: a tab's, or those of a group's tabs.
   *
   * @returns The elements.
   */
  #draggedElements(): HTMLElement[] {
    const dragged = this.#dragged
    if (!dragged) return []
    const tabs = dragged.kind === "tab" ? [{ id: dragged.id }] : tabsOfGroup(this.#workspace, dragged.id)
    return tabs.flatMap(({ id }) => this.#elements.get(id) ?? [])
  }

  /**
   * Returns the group a dragged tab would join: the one whose chip is under the pointer, unless the tab is already in it.
   *
   * @param target - The element under the pointer.
   * @returns The group's id, or undefined if the tab would only move.
   */
  #dropGroup(target: EventTarget | null): string | undefined {
    const dragged = this.#dragged
    if (dragged?.kind !== "tab") return undefined
    const group = this.#groupAt(target)
    const tab = this.#workspace.tabs.find(({ id }) => id === dragged.id)
    return group !== undefined && tab?.groupId !== group ? group : undefined
  }

  /**
   * Moves a dragged tab to where it was dropped.
   *
   * @param id - The tab's id.
   * @param target - The place it was dropped at, before the tab at this index.
   */
  #moveTabTo(id: string, target: number): void {
    const from = this.#workspace.tabs.findIndex((tab) => tab.id === id)
    if (from >= 0) this.#actions.move(id, from < target ? target - 1 : target)
  }

  /**
   * Moves a dragged group to where it was dropped. Dropped onto itself, it stays.
   *
   * @param groupId - The group's id.
   * @param target - The place it was dropped at, before the tab at this index.
   */
  #moveGroupTo(groupId: string, target: number): void {
    const members = tabsOfGroup(this.#workspace, groupId)
    const first = members[0]
    if (!first) return
    const from = this.#workspace.tabs.indexOf(first)
    if (target >= from && target <= from + members.length) return
    this.#actions.moveGroup(groupId, target > from ? target - members.length : target)
  }

  /**
   * Returns where a dragged tab would go. In the row under the pointer, or the nearest one above
   * it, that is before the first shown tab whose middle is right of the pointer, or else after
   * the row's last tab.
   *
   * @param x - The pointer's distance from the left of the window.
   * @param y - The pointer's distance from the top of the window.
   * @returns The place among the tabs, with the line that shows it.
   */
  #dropAt(x: number, y: number): DropPlace {
    const shown = this.#workspace.tabs.flatMap(({ id }, index) => {
      const element = this.#elements.get(id)
      return element && !element.hidden ? [{ id, index, box: element.getBoundingClientRect() }] : []
    })
    const rowTop = (shown.findLast(({ box }) => box.top <= y) ?? shown[0])?.box.top ?? 0
    const row = shown.filter(({ box }) => Math.abs(box.top - rowTop) <= box.height / 2)
    const before = row.find(({ box }) => x < box.left + box.width / 2)
    if (before) return { index: before.index, line: { id: before.id, side: "before" } }
    const last = row.at(-1)
    if (!last) return { index: this.#workspace.tabs.length, line: null }
    const next = shown[shown.indexOf(last) + 1]
    return { index: next?.index ?? this.#workspace.tabs.length, line: { id: last.id, side: "after" } }
  }

  /**
   * Shows where a dragged tab would go, with a line before or after a tab.
   *
   * @param line - The tab and its side, or null to show nothing.
   */
  #showDropAt(line: DropPlace["line"]): void {
    for (const [id, element] of this.#elements) {
      element.classList.toggle(CLASS.dropBefore, line?.id === id && line.side === "before")
      element.classList.toggle(CLASS.dropAfter, line?.id === id && line.side === "after")
    }
  }

  /**
   * Shows which group a dragged tab would join, by marking the tab with its chip.
   *
   * @param groupId - The group's id, or undefined to mark none.
   */
  #showDropInto(groupId: string | undefined): void {
    for (const element of this.#elements.values()) {
      const isTarget = groupId !== undefined && element.querySelector(`.${CLASS.groupChip}`) !== null
      element.classList.toggle(CLASS.dropInto, isTarget && element.dataset["groupId"] === groupId)
    }
  }
}

/**
 * Returns the tooltip of a tab: where its file is or that it compares two, its group, and why its file can't be read.
 *
 * @param tab - The tab.
 * @param mark - What it shows about its file.
 * @param group - Its group, if any.
 * @returns The tooltip.
 */
function tabTitle(tab: Tab, mark: TabMark | undefined, group: TabGroup | undefined): string {
  const lines = [tab.label ?? tab.name]
  const { location } = tab
  if (location.kind === "url") lines.push(pathOf(location.url))
  else if (location.kind === "handle") lines.push(m.fileFromComputer())
  else if (location.kind === "compare") lines.push(m.comparesTwoFiles())
  else lines.push(m.keptForSession())
  if (tab.pinned) lines.push(m.pinnedTab())
  if (group) lines.push(m.inGroup({ group: group.name }))
  if (mark === "unreadable") lines.push(m.fileUnreadableTitle({ name: tab.name }))
  if (mark === "needs-permission") lines.push(m.fileNeedsPermissionTitle({ name: tab.name }))
  if (mark === "stored-copy") lines.push(m.showsStoredCopy())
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
