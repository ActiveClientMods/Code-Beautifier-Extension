/**
 * The elements of the tab strip: a tab with its name, pin, mark and buttons, the chip of a
 * group, and what they tell the pointer and screen readers.
 *
 * @packageDocumentation
 */
import { m } from "../../paraglide/messages";
import { CLASS } from "../../view/classes";
import { appendSpan, createButton, createElement } from "../../view/dom";
import { createIcon } from "../../view/icons";
import { comparisonOf, type Tab, type TabGroup } from "../state/workspace";
import { ACTION, type Action } from "../../view/actions";

/** What a tab shows about its file beyond its name. */
export type TabMark = "loading" | "unreadable" | "needs-permission" | "stored-copy";

/** What a tab's element shows. */
export interface TabLook {
  /** The tab. */
  readonly tab: Tab;
  /** The name it shows. */
  readonly label: string;
  /** What the tab shows about its file beyond its name, or undefined if nothing. */
  readonly mark: TabMark | undefined;
  /** The tab's group, if any. */
  readonly group: TabGroup | undefined;
  /** Whether it is its group's first tab, which carries the group's chip. */
  readonly isHeader: boolean;
  /** The number of tabs in its group. */
  readonly groupSize: number;
}

/**
 * Returns the id of the element of a tab.
 *
 * @param id - The tab's id.
 * @returns The element's id.
 */
export const tabElementId = (id: string): string => `xb-tab-${id}`;

/**
 * Returns the id of the panel that shows a tab's file.
 *
 * @param id - The tab's id.
 * @returns The panel's id.
 */
export const tabPanelId = (id: string): string => `xb-panel-${id}`;

/**
 * Creates the empty element of a tab.
 *
 * @param id - The tab's id.
 * @returns The element, which {@link fillTab} fills.
 */
export function createTabElement(id: string): HTMLElement {
  const element = createElement("div", CLASS.tab);
  element.id = tabElementId(id);
  element.dataset["tabId"] = id;
  element.setAttribute("role", "tab");
  element.setAttribute("aria-controls", tabPanelId(id));
  return element;
}

/**
 * Fills the element of a tab with its group's chip, its name, its pin, its mark and its
 * buttons. The first tab of a collapsed group shows only the chip.
 *
 * @param element - The element.
 * @param look - What it shows.
 */
export function fillTab(element: HTMLElement, look: TabLook): void {
  const { tab, label, mark, group } = look;
  const chipOf = look.isHeader ? group : undefined;
  element.draggable = true;
  element.dataset["pinned"] = String(tab.pinned);
  if (mark) element.dataset["mark"] = mark;
  else delete element.dataset["mark"];
  element.title = chipOf?.collapsed ? m.groupChipTitle({ group: chipOf.name }) : tabTitle(tab, mark, group);
  element.replaceChildren();
  if (chipOf) element.appendChild(createChip(chipOf, look.groupSize));
  if (chipOf?.collapsed) return;
  if (tab.pinned) element.appendChild(createIcon("pin"));
  if (comparisonOf(tab)) element.appendChild(createIcon("compare"));
  appendSpan(element, label, CLASS.tabLabel);
  if (mark && mark !== "loading") element.appendChild(createElement("span", CLASS.tabMark)).ariaHidden = "true";
  element.appendChild(createTabButton(m.tabMenu(), ACTION.tabMenu, "ellipsis", CLASS.tabMore));
  if (!tab.pinned) element.appendChild(createTabButton(m.closeTabTitle(), ACTION.closeTab, "close", CLASS.tabClose));
}

/**
 * Shows which group a tab is in: by its colour, by what screen readers hear, and, in a
 * collapsed group, by hiding it unless it is the group's first tab.
 *
 * @param element - The tab's element.
 * @param look - What it shows.
 */
export function showGroup(element: HTMLElement, look: TabLook): void {
  const { group, isHeader } = look;
  element.hidden = group?.collapsed === true && !isHeader;
  if (group) {
    element.dataset["groupId"] = group.id;
    element.dataset["color"] = group.color;
    element.setAttribute("aria-description", m.inGroup({ group: group.name }));
  } else {
    delete element.dataset["groupId"];
    delete element.dataset["color"];
    element.removeAttribute("aria-description");
  }
  if (isHeader && group?.collapsed === true) {
    element.dataset["collapsed"] = "true";
    element.setAttribute("aria-expanded", "false");
    element.setAttribute("aria-label", m.collapsedGroup({ group: group.name, count: look.groupSize }));
  } else {
    delete element.dataset["collapsed"];
    element.removeAttribute("aria-expanded");
    element.removeAttribute("aria-label");
  }
}

/**
 * Returns the tab of an element in the strip.
 *
 * @param target - The element, or something in it.
 * @returns The tab's id, or undefined outside the tabs.
 */
export function tabIdAt(target: EventTarget | null): string | undefined {
  const element = target instanceof Element ? target.closest<HTMLElement>(`.${CLASS.tab}`) : null;
  return element?.dataset["tabId"];
}

/**
 * Returns the group whose chip an element is, or is in: a chip, or a collapsed group's tab.
 *
 * @param target - The element, or something in it.
 * @returns The group's id, or undefined elsewhere.
 */
export function groupIdAt(target: EventTarget | null): string | undefined {
  if (!(target instanceof Element)) return undefined;
  const chip = target.closest<HTMLElement>(`.${CLASS.groupChip}`);
  if (chip) return chip.dataset["groupId"];
  const tab = target.closest<HTMLElement>(`.${CLASS.tab}`);
  return tab?.dataset["collapsed"] === "true" ? tab.dataset["groupId"] : undefined;
}

/**
 * Creates the chip of a group, which only the pointer uses. The keyboard has the keys and the menu of its tabs instead.
 *
 * @param group - The group.
 * @param size - The number of its tabs, which a collapsed group shows.
 * @returns The chip.
 */
function createChip(group: TabGroup, size: number): HTMLElement {
  const chip = createElement("span", CLASS.groupChip);
  chip.dataset["groupId"] = group.id;
  chip.dataset["color"] = group.color;
  chip.draggable = true;
  chip.ariaHidden = "true";
  chip.title = m.groupChipTitle({ group: group.name });
  appendSpan(chip, group.name);
  if (group.collapsed) appendSpan(chip, String(size));
  return chip;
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
function createTabButton(
  title: string,
  action: Action,
  icon: "close" | "ellipsis",
  className: string,
): HTMLButtonElement {
  const button = createButton({ label: title, action, icon, iconOnly: true });
  button.classList.add(className);
  button.tabIndex = -1;
  button.ariaHidden = "true";
  return button;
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
  const lines = [tab.label ?? tab.name];
  const { location } = tab;
  if (location.kind === "url") lines.push(pathOf(location.url));
  else if (location.kind === "response") lines.push(location.url);
  else if (location.kind === "handle") lines.push(m.fileFromComputer());
  else if (location.kind === "compare") lines.push(m.comparesTwoFiles());
  else lines.push(m.keptForSession());
  if (tab.pinned) lines.push(m.pinnedTab());
  if (group) lines.push(m.inGroup({ group: group.name }));
  if (mark === "unreadable") lines.push(m.fileUnreadableTitle({ name: tab.name }));
  if (mark === "needs-permission") lines.push(m.fileNeedsPermissionTitle({ name: tab.name }));
  if (mark === "stored-copy") lines.push(m.showsStoredCopy());
  return lines.join("\n");
}

/**
 * Returns the path of a local file as the system writes it, such as `C:/data/a.xml`.
 *
 * @param url - The file's address.
 * @returns The path, or the address if it is not a local file's.
 */
function pathOf(url: string): string {
  try {
    const { protocol, pathname } = new URL(url);
    if (protocol !== "file:") return url;
    const path = decodeURIComponent(pathname);
    return /^\/[A-Za-z]:\//.test(path) ? path.slice(1) : path;
  } catch {
    return url;
  }
}
