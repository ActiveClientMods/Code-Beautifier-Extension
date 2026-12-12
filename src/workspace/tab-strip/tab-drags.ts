/**
 * Dragging tabs and groups to another place in the tab strip, and tabs onto a group's chip.
 *
 * @packageDocumentation
 */
import { CLASS } from "../../view/classes";
import { tabsOfGroup, type Workspace } from "../state/workspace";
import { groupIdAt, tabIdAt } from "./tab-elements";

/** The type of the data a dragged tab or group carries, so other drags are told apart. */
const TAB_DRAG_TYPE = "application/x-xb-tab";

/** What is being dragged: a tab, or a group with its tabs. */
interface Dragged {
  /** Whether a tab or a group is dragged. */
  readonly kind: "tab" | "group";
  /** The id of the tab or the group. */
  readonly id: string;
}

/** Where a dragged tab would go, and the tab whose side shows it with a line. */
interface DropPlace {
  /** The place among the tabs, from 0 to their number. */
  readonly index: number;
  /** The tab with the line and on which side, or null if the place is after the last tab. */
  readonly line: { readonly id: string; readonly side: "before" | "after" } | null;
}

/** The strip whose tabs are dragged, and what a drop asks it to do. */
export interface DragHost {
  /** The element that holds the tabs. */
  readonly list: HTMLElement;
  /** The element of each tab, by its id. */
  readonly elements: ReadonlyMap<string, HTMLElement>;
  /** Returns the workspace the strip shows. */
  readonly workspace: () => Workspace;
  /** Moves a tab to a new place among all tabs, as `moveTab` takes it. */
  readonly move: (id: string, index: number) => void;
  /** Moves a group to a new place among all tabs, as `moveGroup` takes it. */
  readonly moveGroup: (groupId: string, index: number) => void;
  /** Adds a tab to a group, after it was dropped on the group's chip. */
  readonly addToGroup: (tabId: string, groupId: string) => void;
}

/**
 * Lets tabs and groups be dragged to another place, and tabs onto a group's chip, showing where they would go.
 *
 * @remarks
 * A tab goes before the first tab of the row under the pointer whose middle is right of it,
 * or after the row's last tab. A group moves with all its tabs.
 */
export class TabDrags {
  readonly #host: DragHost;
  #dragged: Dragged | null = null;

  /**
   * Starts following drags in the strip.
   *
   * @param host - The strip and what a drop asks it to do.
   */
  constructor(host: DragHost) {
    this.#host = host;
    const { list } = host;
    list.addEventListener("dragstart", (event) => {
      this.#onDragStart(event);
    });
    list.addEventListener("dragover", (event) => {
      if (!event.dataTransfer?.types.includes(TAB_DRAG_TYPE)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const into = this.#dropGroup(event.target);
      this.#showDropInto(into);
      this.#showDropAt(into === undefined ? this.#dropAt(event.clientX, event.clientY).line : null);
    });
    list.addEventListener("dragleave", (event) => {
      if (event.relatedTarget instanceof Node && list.contains(event.relatedTarget)) return;
      this.#clearDropMarks();
    });
    list.addEventListener("drop", (event) => {
      this.#onDrop(event);
    });
    list.addEventListener("dragend", () => {
      for (const element of this.#draggedElements()) element.classList.remove(CLASS.tabDragged);
      this.#dragged = null;
      this.#clearDropMarks();
    });
  }

  /**
   * Starts dragging the tab or the group under the pointer.
   *
   * @param event - The start of the drag.
   */
  #onDragStart(event: DragEvent): void {
    const id = tabIdAt(event.target);
    if (!id || !event.dataTransfer) return;
    const group = groupIdAt(event.target);
    this.#dragged = group === undefined ? { kind: "tab", id } : { kind: "group", id: group };
    event.dataTransfer.setData(TAB_DRAG_TYPE, this.#dragged.id);
    event.dataTransfer.effectAllowed = "move";
    for (const element of this.#draggedElements()) element.classList.add(CLASS.tabDragged);
  }

  /**
   * Moves what was dragged to where it was dropped, or adds a tab to the group whose chip it was dropped on.
   *
   * @param event - The drop.
   */
  #onDrop(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes(TAB_DRAG_TYPE)) return;
    event.preventDefault();
    event.stopPropagation();
    const into = this.#dropGroup(event.target);
    const target = this.#dropAt(event.clientX, event.clientY).index;
    this.#clearDropMarks();
    const dragged = this.#dragged;
    if (!dragged) return;
    if (dragged.kind === "tab" && into !== undefined) this.#host.addToGroup(dragged.id, into);
    else if (dragged.kind === "tab") this.#moveTabTo(dragged.id, target);
    else this.#moveGroupTo(dragged.id, target);
  }

  /**
   * Returns the elements of what is being dragged: a tab's, or those of a group's tabs.
   *
   * @returns The elements.
   */
  #draggedElements(): HTMLElement[] {
    const dragged = this.#dragged;
    if (!dragged) return [];
    const tabs = dragged.kind === "tab" ? [{ id: dragged.id }] : tabsOfGroup(this.#host.workspace(), dragged.id);
    return tabs.flatMap(({ id }) => this.#host.elements.get(id) ?? []);
  }

  /**
   * Returns the group a dragged tab would join: the one whose chip is under the pointer, unless the tab is already in it.
   *
   * @param target - The element under the pointer.
   * @returns The group's id, or undefined if the tab would only move.
   */
  #dropGroup(target: EventTarget | null): string | undefined {
    const dragged = this.#dragged;
    if (dragged?.kind !== "tab") return undefined;
    const group = groupIdAt(target);
    const tab = this.#host.workspace().tabs.find(({ id }) => id === dragged.id);
    return group !== undefined && tab?.groupId !== group ? group : undefined;
  }

  /**
   * Moves a dragged tab to where it was dropped.
   *
   * @param id - The tab's id.
   * @param target - The place it was dropped at, before the tab at this index.
   */
  #moveTabTo(id: string, target: number): void {
    const from = this.#host.workspace().tabs.findIndex((tab) => tab.id === id);
    if (from >= 0) this.#host.move(id, from < target ? target - 1 : target);
  }

  /**
   * Moves a dragged group to where it was dropped. Dropped onto itself, it stays.
   *
   * @param groupId - The group's id.
   * @param target - The place it was dropped at, before the tab at this index.
   */
  #moveGroupTo(groupId: string, target: number): void {
    const workspace = this.#host.workspace();
    const members = tabsOfGroup(workspace, groupId);
    const first = members[0];
    if (!first) return;
    const from = workspace.tabs.indexOf(first);
    if (target >= from && target <= from + members.length) return;
    this.#host.moveGroup(groupId, target > from ? target - members.length : target);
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
    const { tabs } = this.#host.workspace();
    const shown = tabs.flatMap(({ id }, index) => {
      const element = this.#host.elements.get(id);
      return element && !element.hidden ? [{ id, index, box: element.getBoundingClientRect() }] : [];
    });
    const rowTop = (shown.findLast(({ box }) => box.top <= y) ?? shown[0])?.box.top ?? 0;
    const row = shown.filter(({ box }) => Math.abs(box.top - rowTop) <= box.height / 2);
    const before = row.find(({ box }) => x < box.left + box.width / 2);
    if (before) return { index: before.index, line: { id: before.id, side: "before" } };
    const last = row.at(-1);
    if (!last) return { index: tabs.length, line: null };
    const next = shown[shown.indexOf(last) + 1];
    return { index: next?.index ?? tabs.length, line: { id: last.id, side: "after" } };
  }

  /** Takes away the marks of where a dragged tab would go. */
  #clearDropMarks(): void {
    this.#showDropAt(null);
    this.#showDropInto(undefined);
  }

  /**
   * Shows where a dragged tab would go, with a line before or after a tab.
   *
   * @param line - The tab and its side, or null to show nothing.
   */
  #showDropAt(line: DropPlace["line"]): void {
    for (const [id, element] of this.#host.elements) {
      element.classList.toggle(CLASS.dropBefore, line?.id === id && line.side === "before");
      element.classList.toggle(CLASS.dropAfter, line?.id === id && line.side === "after");
    }
  }

  /**
   * Shows which group a dragged tab would join, by marking the tab with its chip.
   *
   * @param groupId - The group's id, or undefined to mark none.
   */
  #showDropInto(groupId: string | undefined): void {
    for (const element of this.#host.elements.values()) {
      const isTarget = groupId !== undefined && element.querySelector(`.${CLASS.groupChip}`) !== null;
      element.classList.toggle(CLASS.dropInto, isTarget && element.dataset["groupId"] === groupId);
    }
  }
}
