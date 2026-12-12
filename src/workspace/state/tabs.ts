/**
 * Changes to the tabs of a workspace: opening, bringing to the front, closing, pinning,
 * moving, renaming and pointing a tab at another file.
 *
 * @packageDocumentation
 */

import { removeFromGroup } from "./groups";
import { closeTabs, pastGroups, pinnedCount, replaceTab, sectionOf, settle } from "./rules";
import { sidesOf, type Tab, tabById, type TabLocation, type Workspace } from "./workspace";

/**
 * Adds a tab at the end of its section: after the other pinned tabs if it is pinned, after
 * every tab otherwise. It is in no group.
 *
 * @param workspace - The workspace.
 * @param tab - The new tab. A tab with the same id is not added again.
 * @param activate - Whether the new tab comes to the front.
 * @returns The workspace with the tab.
 */
export function openTab(workspace: Workspace, tab: Tab, activate = true): Workspace {
  if (tabById(workspace, tab.id)) return activate ? activateTab(workspace, tab.id) : workspace;
  const added: Tab = tab.groupId === undefined ? tab : { ...tab, groupId: undefined };
  const index = tab.pinned ? pinnedCount(workspace.tabs) : workspace.tabs.length;
  const tabs = workspace.tabs.toSpliced(index, 0, added);
  return { ...workspace, tabs, activeId: activate || workspace.activeId === null ? tab.id : workspace.activeId };
}

/**
 * Brings a tab to the front, and opens its group if it was collapsed.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @returns The workspace, unchanged if there is no such tab or it is already in front.
 */
export function activateTab(workspace: Workspace, id: string): Workspace {
  if (workspace.activeId === id || !tabById(workspace, id)) return workspace;
  return settle({ ...workspace, activeId: id });
}

/**
 * Closes a tab. If it was in front, the tab to its right comes to the front, or else the one to its left.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @returns The workspace without the tab, unchanged if there is no such tab.
 */
export function closeTab(workspace: Workspace, id: string): Workspace {
  return closeTabs(workspace, (tab) => tab.id === id);
}

/**
 * Closes the tabs that are not pinned, except one, which comes to the front. The files a
 * comparison compares stay open with it.
 *
 * @param workspace - The workspace.
 * @param id - The tab to keep.
 * @returns The workspace, unchanged if there is no such tab.
 */
export function closeOtherTabs(workspace: Workspace, id: string): Workspace {
  const kept = tabById(workspace, id);
  if (!kept) return workspace;
  const sides = sidesOf(kept);
  return activateTab(
    closeTabs(workspace, (tab) => tab.id !== id && !tab.pinned && !sides.has(tab.id)),
    id,
  );
}

/**
 * Closes the tabs to the right of one that are not pinned. If the tab in front is closed, that
 * one comes to the front. The files a comparison compares stay open with it.
 *
 * @param workspace - The workspace.
 * @param id - The tab whose right side is closed.
 * @returns The workspace, unchanged if there is no such tab.
 */
export function closeTabsToTheRight(workspace: Workspace, id: string): Workspace {
  const index = workspace.tabs.findIndex((tab) => tab.id === id);
  const kept = workspace.tabs[index];
  if (!kept) return workspace;
  const sides = sidesOf(kept);
  const right = new Set(workspace.tabs.slice(index + 1).filter((tab) => !tab.pinned && !sides.has(tab.id)));
  const closed = closeTabs(workspace, (tab) => right.has(tab));
  return closed.activeId === workspace.activeId ? closed : activateTab(closed, id);
}

/**
 * Pins a tab or unpins it. A pinned tab goes to the end of the pinned tabs, an unpinned one to
 * the start of the others, so it moves as little as it can. A tab in a group leaves it first.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @param pinned - Whether it is to be pinned.
 * @returns The workspace, unchanged if there is no such tab or it already is as asked.
 */
export function setPinned(workspace: Workspace, id: string, pinned: boolean): Workspace {
  const before = tabById(workspace, id);
  if (!before || before.pinned === pinned) return workspace;
  const ungrouped = removeFromGroup(workspace, id);
  const tab = tabById(ungrouped, id) ?? before;
  const others = ungrouped.tabs.filter((other) => other !== tab);
  const tabs = others.toSpliced(pinnedCount(others), 0, { ...tab, pinned });
  return { ...ungrouped, tabs };
}

/**
 * Moves a tab to another place among the tabs of its section, pinned or not. A tab in a group
 * stays in it. Any other tab goes around groups, never into one.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @param index - Its new place among all tabs. A place outside its section, or its group, is
 *   moved to the nearest end. A place inside another group is moved past the group.
 * @returns The workspace, unchanged if there is no such tab or it stays where it is.
 */
export function moveTab(workspace: Workspace, id: string, index: number): Workspace {
  const from = workspace.tabs.findIndex((tab) => tab.id === id);
  const tab = workspace.tabs[from];
  if (!tab) return workspace;
  const others = workspace.tabs.toSpliced(from, 1);
  const first = tab.groupId === undefined ? -1 : others.findIndex((other) => other.groupId === tab.groupId);
  const [start, end] =
    first < 0
      ? sectionOf(others, tab.pinned)
      : [first, others.findLastIndex((other) => other.groupId === tab.groupId) + 1];
  let to = Math.min(Math.max(Math.trunc(index), start), end);
  if (Number.isNaN(to)) return workspace;
  if (first < 0) to = pastGroups(others, to, to > from);
  if (to === from) return workspace;
  return { ...workspace, tabs: others.toSpliced(to, 0, tab) };
}

/**
 * Gives a tab a name of its own, or takes it away.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @param label - The new name. Spaces around it are dropped. An empty name, or the file's own
 *   name, goes back to the file's name.
 * @returns The workspace, unchanged if there is no such tab or the name stays the same.
 */
export function renameTab(workspace: Workspace, id: string, label: string): Workspace {
  const tab = tabById(workspace, id);
  if (!tab) return workspace;
  const trimmed = label.trim();
  const next = trimmed === "" || trimmed === tab.name ? undefined : trimmed;
  if (next === tab.label) return workspace;
  return replaceTab(workspace, tab, { ...tab, label: next });
}

/**
 * Points a tab at another file, such as the one the user chose in place of a file that moved.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @param name - The name of the new file.
 * @param location - Where the new file is read from.
 * @returns The workspace, unchanged if there is no such tab.
 */
export function replaceFile(workspace: Workspace, id: string, name: string, location: TabLocation): Workspace {
  const tab = tabById(workspace, id);
  if (!tab) return workspace;
  return replaceTab(workspace, tab, { ...tab, name, location });
}
