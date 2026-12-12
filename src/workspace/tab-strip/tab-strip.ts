import { m } from "../../paraglide/messages";
import type { ManyTabs } from "../../settings/settings";
import { CLASS } from "../../view/classes";
import type { Component } from "../../view/component";
import type { MenuPlace } from "../../view/components/menu";
import { createButton, createElement } from "../../view/dom";
import { tabLabels } from "../state/labels";
import { EMPTY_WORKSPACE, groupById, type Tab, tabsOfGroup, type Workspace } from "../state/workspace";
import { editInPlace } from "./rename-field";
import { TabDrags } from "./tab-drags";
import { createTabElement, fillTab, groupIdAt, showGroup, type TabLook, type TabMark, tabIdAt } from "./tab-elements";
import { ACTION } from "../../view/actions";

/** What the tab strip asks its owner to do. */
export interface TabStripActions {
  /** Brings a tab to the front. */
  readonly activate: (id: string) => void;
  /** Closes a tab. */
  readonly close: (id: string) => void;
  /** Moves a tab to a new place among all tabs, as `moveTab` takes it. */
  readonly move: (id: string, index: number) => void;
  /** Gives a tab the name the user typed. */
  readonly rename: (id: string, label: string) => void;
  /** Opens the menu of a tab, under its button or where the pointer was. */
  readonly openMenu: (id: string, place: MenuPlace) => void;
  /** Opens files in new tabs, after a click on +. */
  readonly add: () => void;
  /** Collapses a group to its chip, or opens it again. */
  readonly toggleGroup: (groupId: string) => void;
  /** Gives a group the name the user typed. */
  readonly renameGroup: (groupId: string, name: string) => void;
  /** Opens the menu of a group, where the pointer was or under its chip. */
  readonly openGroupMenu: (groupId: string, place: MenuPlace) => void;
  /** Adds a tab to a group, after it was dropped on the group's chip. */
  readonly addToGroup: (tabId: string, groupId: string) => void;
  /** Moves a group to a new place among all tabs, as `moveGroup` takes it. */
  readonly moveGroup: (groupId: string, index: number) => void;
}

/** How far one line of the mouse wheel moves the tabs, in pixels. */
const WHEEL_LINE = 40;

/** Which way the arrow keys go among the tabs. */
const ARROW_STEPS: Partial<Record<string, 1 | -1>> = { ArrowLeft: -1, ArrowRight: 1 };

/** What a key asks of a tab, or of a collapsed group: other than going to another tab. */
type TabCommand = "close" | "rename" | "menu" | "open";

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
  readonly element = createElement("div", CLASS.tabStrip);
  readonly #list = createElement("div", CLASS.tabList);
  readonly #actions: TabStripActions;
  readonly #elements = new Map<string, HTMLElement>();
  #workspace: Workspace = EMPTY_WORKSPACE;
  #marks: ReadonlyMap<string, TabMark> = new Map();
  /** The tab being renamed, whose element keeps its input while the strip is drawn again. */
  #renaming: string | null = null;
  /** The group being renamed, whose first tab keeps its input while the strip is drawn again. */
  #renamingGroup: string | null = null;
  /** The tab last brought into view, so the row only moves when another one comes to the front. */
  #revealedId: string | null = null;

  /**
   * Creates the strip, without tabs until {@link TabStrip.render} is called.
   *
   * @param actions - What to do when the user asks for something.
   */
  constructor(actions: TabStripActions) {
    this.#actions = actions;
    this.#list.setAttribute("role", "tablist");
    this.#list.setAttribute("aria-label", m.tabsLabel());
    this.element.append(
      this.#list,
      createButton({
        label: m.openFiles(),
        action: ACTION.openFiles,
        title: m.openFilesTitle(),
        icon: "plus",
        iconOnly: true,
        onClick: () => {
          actions.add();
        },
      }),
    );
    this.#listenToPointer();
    this.#list.addEventListener("keydown", (event) => {
      this.#onKeyDown(event);
    });
    new TabDrags({
      list: this.#list,
      elements: this.#elements,
      workspace: () => this.#workspace,
      move: actions.move,
      moveGroup: actions.moveGroup,
      addToGroup: actions.addToGroup,
    });
  }

  /**
   * Shows a workspace: its tabs in order, their groups, which one is in front, and the marks of their files.
   *
   * @param workspace - The workspace.
   * @param marks - What each tab shows about its file, by its id.
   */
  render(workspace: Workspace, marks: ReadonlyMap<string, TabMark> = new Map()): void {
    const hadFocus = this.#list.contains(document.activeElement);
    this.#workspace = workspace;
    this.#marks = marks;
    this.#removeClosed();
    const labels = tabLabels(workspace.tabs);
    workspace.tabs.forEach((tab, index) => {
      this.#renderTab(tab, index, labels.get(tab.id) ?? tab.name);
    });
    const active = workspace.activeId === null ? undefined : this.#elements.get(workspace.activeId);
    if (hadFocus && !this.#list.contains(document.activeElement)) active?.focus();
    if (workspace.activeId !== this.#revealedId) this.#reveal();
  }

  /** Removes the elements of the tabs that closed, and stops renaming a tab or group that is gone. */
  #removeClosed(): void {
    const workspace = this.#workspace;
    const ids = new Set(workspace.tabs.map(({ id }) => id));
    for (const [id, element] of this.#elements) {
      if (ids.has(id)) continue;
      element.remove();
      this.#elements.delete(id);
    }
    if (this.#renaming !== null && !ids.has(this.#renaming)) this.#renaming = null;
    if (this.#renamingGroup !== null && !groupById(workspace, this.#renamingGroup)) this.#renamingGroup = null;
  }

  /**
   * Shows a tab in its place, with its group and whether it is in front. A tab or group being
   * renamed keeps its text field.
   *
   * @param tab - The tab.
   * @param index - Its place among all tabs.
   * @param label - What it is called in the strip.
   */
  #renderTab(tab: Tab, index: number, label: string): void {
    const workspace = this.#workspace;
    const element = this.#elements.get(tab.id) ?? this.#createTab(tab.id);
    const group = tab.groupId === undefined ? undefined : groupById(workspace, tab.groupId);
    const isHeader = group !== undefined && workspace.tabs[index - 1]?.groupId !== group.id;
    const groupSize = group ? tabsOfGroup(workspace, group.id).length : 0;
    const look: TabLook = { tab, label, mark: this.#marks.get(tab.id), group, isHeader, groupSize };
    const isEditing = tab.id === this.#renaming || (isHeader && group.id === this.#renamingGroup);
    if (!isEditing) fillTab(element, look);
    showGroup(element, look);
    const isActive = tab.id === workspace.activeId;
    element.setAttribute("aria-selected", String(isActive));
    element.tabIndex = isActive ? 0 : -1;
    if (this.#list.children[index] !== element) this.#list.insertBefore(element, this.#list.children[index] ?? null);
  }

  /**
   * Sets what the tabs do when they don't fit in one row, and brings the tab in front into view.
   *
   * @param mode - Shrink, scroll or wrap.
   */
  setManyTabs(mode: ManyTabs): void {
    this.element.dataset["manyTabs"] = mode;
    this.#reveal();
  }

  /**
   * Scrolls the row of tabs so the tab in front is in view. A strip that isn't on the page yet tries again at the next drawing.
   */
  #reveal(): void {
    const id = this.#workspace.activeId;
    const element = id === null ? undefined : this.#elements.get(id);
    if (!this.#list.isConnected) return;
    this.#revealedId = id;
    if (!element || element.hidden) return;
    const box = element.getBoundingClientRect();
    const view = this.#list.getBoundingClientRect();
    if (box.left < view.left) this.#list.scrollLeft -= view.left - box.left;
    else if (box.right > view.right) this.#list.scrollLeft += Math.min(box.right - view.right, box.left - view.left);
  }

  /**
   * Lets the mouse wheel scroll a row of tabs that doesn't fit, which the browser only scrolls up and down.
   *
   * @param event - The turn of the wheel.
   */
  #onWheel(event: WheelEvent): void {
    const list = this.#list;
    // Zooming, scrolling sideways with Shift or a touchpad, and a row that fits are left to the browser
    if (event.ctrlKey || event.shiftKey || event.deltaX !== 0 || event.deltaY === 0) return;
    if (list.scrollWidth <= list.clientWidth) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? WHEEL_LINE : event.deltaMode === 2 ? list.clientWidth : 1;
    list.scrollLeft += event.deltaY * unit;
  }

  /**
   * Moves the keyboard focus to a tab.
   *
   * @param id - The tab's id.
   */
  focusTab(id: string): void {
    this.#elements.get(id)?.focus();
  }

  /**
   * Lets the user type a new name for a tab, in place of its name. Enter or leaving the field
   * keeps the name, Escape keeps the old one.
   *
   * @param id - The tab's id.
   */
  startRename(id: string): void {
    const element = this.#elements.get(id);
    const tab = this.#workspace.tabs.find((each) => each.id === id);
    const label = element?.querySelector(`.${CLASS.tabLabel}`);
    if (!element || !tab || !label) return;
    this.#renaming = id;
    editInPlace({ element, replaced: label, value: tab.label ?? tab.name, label: m.renameTab() }, (value) => {
      this.#renaming = null;
      if (value !== null) this.#actions.rename(id, value);
      this.render(this.#workspace, this.#marks);
    });
  }

  /**
   * Lets the user type a new name for a group, in place of its chip. Enter or leaving the field
   * keeps the name, Escape keeps the old one.
   *
   * @param groupId - The group's id.
   */
  startGroupRename(groupId: string): void {
    const group = groupById(this.#workspace, groupId);
    const first = tabsOfGroup(this.#workspace, groupId)[0];
    const element = first && this.#elements.get(first.id);
    const chip = element?.querySelector(`.${CLASS.groupChip}`);
    if (!group || !element || !chip) return;
    this.#renamingGroup = groupId;
    editInPlace({ element, replaced: chip, value: group.name, label: m.renameGroup() }, (value) => {
      this.#renamingGroup = null;
      if (value !== null) this.#actions.renameGroup(groupId, value);
      this.render(this.#workspace, this.#marks);
    });
  }

  /**
   * Creates the element of a tab and keeps it.
   *
   * @param id - The tab's id.
   * @returns The element, which {@link TabStrip.render} fills.
   */
  #createTab(id: string): HTMLElement {
    const element = createTabElement(id);
    this.#elements.set(id, element);
    return element;
  }

  /**
   * Follows the pointer: a click brings a tab to the front, a middle click closes it, a double
   * click renames it, and a right click opens its menu or its group's.
   */
  #listenToPointer(): void {
    const list = this.#list;
    list.addEventListener("click", (event) => {
      this.#onClick(event);
    });
    list.addEventListener("mousedown", (event) => {
      // A middle click would start scrolling instead of closing
      if (event.button === 1) event.preventDefault();
    });
    list.addEventListener("auxclick", (event) => {
      const id = tabIdAt(event.target);
      if (id && event.button === 1 && groupIdAt(event.target) === undefined) this.#actions.close(id);
    });
    list.addEventListener("dblclick", (event) => {
      const id = tabIdAt(event.target);
      const isTab = groupIdAt(event.target) === undefined && !(event.target instanceof HTMLButtonElement);
      if (id && isTab) this.startRename(id);
    });
    list.addEventListener("contextmenu", (event) => {
      const id = tabIdAt(event.target);
      if (!id || this.#renaming === id) return;
      event.preventDefault();
      const group = groupIdAt(event.target);
      const place = { x: event.clientX, y: event.clientY };
      if (group === undefined) this.#actions.openMenu(id, place);
      else this.#actions.openGroupMenu(group, place);
    });
    list.addEventListener(
      "wheel",
      (event) => {
        this.#onWheel(event);
      },
      { passive: false },
    );
  }

  /**
   * Collapses or opens a group, closes a tab, opens its menu or brings it to the front, by where it was clicked.
   *
   * @param event - The click.
   */
  #onClick(event: MouseEvent): void {
    const id = tabIdAt(event.target);
    if (!id || this.#renaming === id) return;
    const group = groupIdAt(event.target);
    if (group !== undefined) {
      // The second click of a double click would undo the first, and the tab in front would have changed
      if (event.detail < 2) this.#actions.toggleGroup(group);
      return;
    }
    const button = event.target instanceof Element ? event.target.closest(`.${CLASS.button}`) : null;
    if (button?.classList.contains(CLASS.tabClose)) this.#actions.close(id);
    else if (button?.classList.contains(CLASS.tabMore)) this.#actions.openMenu(id, button);
    else this.#actions.activate(id);
  }

  /**
   * Handles the keys of the focused tab, or of the group whose chip it shows: Ctrl+Shift with
   * an arrow moves it, the arrows, Home and End go to another tab, and other keys act on it.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    const id = tabIdAt(event.target);
    const element = id === undefined ? undefined : this.#elements.get(id);
    const index = this.#workspace.tabs.findIndex((tab) => tab.id === id);
    if (!id || !element || index < 0) return;
    const group = element.dataset["collapsed"] === "true" ? element.dataset["groupId"] : undefined;
    const direction = ARROW_STEPS[event.key];
    if (direction !== undefined && event.ctrlKey && event.shiftKey) {
      if (group === undefined) this.#actions.move(id, index + direction);
      else this.#actions.moveGroup(group, index + direction);
      this.focusTab(id);
    } else if (direction !== undefined || event.key === "Home" || event.key === "End") {
      this.#goTo(this.#stopFrom(id, event.key));
    } else if (!this.#run(commandOf(event), id, element, group)) {
      return;
    }
    event.preventDefault();
  }

  /**
   * Returns the tab an arrow key, Home or End goes to, among the tabs that are shown.
   *
   * @param id - The focused tab's id.
   * @param key - The key.
   * @returns The tab's id, or undefined if no tab is shown.
   */
  #stopFrom(id: string, key: string): string | undefined {
    const stops = this.#workspace.tabs.filter((tab) => !this.#elements.get(tab.id)?.hidden).map((tab) => tab.id);
    const direction = ARROW_STEPS[key];
    if (direction !== undefined) return stops[(stops.indexOf(id) + direction + stops.length) % stops.length];
    return key === "Home" ? stops[0] : stops.at(-1);
  }

  /**
   * Moves the focus to a tab and brings it to the front, unless it shows a collapsed group's chip.
   *
   * @param id - The tab's id, or undefined to stay.
   */
  #goTo(id: string | undefined): void {
    if (id === undefined) return;
    if (this.#elements.get(id)?.dataset["collapsed"] !== "true") this.#actions.activate(id);
    this.focusTab(id);
  }

  /**
   * Does what a key asks of a tab, or of the collapsed group whose chip it shows.
   *
   * @param command - What the key asks.
   * @param id - The tab's id.
   * @param element - The tab's element, where a menu opens.
   * @param group - The id of the collapsed group, if the tab shows its chip.
   * @returns Whether the key did something.
   */
  #run(command: TabCommand | undefined, id: string, element: HTMLElement, group: string | undefined): boolean {
    switch (command) {
      case "close":
        if (group !== undefined) return false;
        this.#actions.close(id);
        return true;
      case "rename":
        if (group === undefined) this.startRename(id);
        else this.startGroupRename(group);
        return true;
      case "menu":
        if (group === undefined) this.#actions.openMenu(id, element);
        else this.#actions.openGroupMenu(group, element);
        return true;
      case "open":
        if (group === undefined) this.#actions.activate(id);
        else this.#actions.toggleGroup(group);
        return true;
      case undefined:
        return false;
    }
  }
}

/**
 * Returns what a key asks of a tab, other than going to another tab.
 *
 * @param event - The key press.
 * @returns The command, or undefined if the key asks for none.
 */
function commandOf(event: KeyboardEvent): TabCommand | undefined {
  if (event.key === "Delete") return "close";
  if (event.key === "F2") return "rename";
  if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) return "menu";
  if (event.key === "Enter" || event.key === " ") return "open";
  return undefined;
}
