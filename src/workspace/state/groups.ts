/**
 * Changes to the groups of tabs: making, filling, emptying, closing, naming, colouring,
 * collapsing, pinning and moving them.
 *
 * @packageDocumentation
 */

import { closeTabs, nearestShown, pastGroups, pinnedCount, replaceTab, sectionOf, settle } from "./rules";
import {
  GROUP_COLORS,
  groupById,
  type GroupColor,
  tabById,
  type TabGroup,
  tabsOfGroup,
  type Workspace,
} from "./workspace";

/** What a group has besides its id. */
const GROUP_KEYS = ["name", "color", "pinned", "collapsed"] as const;

/**
 * Puts a tab in a new group of its own, which takes the first colour no other group has. A tab
 * in another group leaves it first, and goes after it.
 *
 * @param workspace - The workspace.
 * @param tabId - The tab's id.
 * @param groupId - The new group's id.
 * @param name - The new group's name.
 * @returns The workspace, unchanged if there is no such tab or a group with that id exists.
 */
export function createGroup(workspace: Workspace, tabId: string, groupId: string, name: string): Workspace {
  if (!tabById(workspace, tabId) || groupById(workspace, groupId)) return workspace;
  const ungrouped = removeFromGroup(workspace, tabId);
  const tab = tabById(ungrouped, tabId);
  if (!tab) return workspace;
  const used = new Set(ungrouped.groups.map(({ color }) => color));
  const color =
    GROUP_COLORS.find((each) => !used.has(each)) ??
    GROUP_COLORS[ungrouped.groups.length % GROUP_COLORS.length] ??
    "blue";
  const group: TabGroup = { id: groupId, name: name.trim(), color, pinned: tab.pinned, collapsed: false };
  return { ...replaceTab(ungrouped, tab, { ...tab, groupId }), groups: [...ungrouped.groups, group] };
}

/**
 * Adds a tab to a group, after the group's other tabs. It leaves its own group, and is pinned
 * when the group is and only then.
 *
 * @param workspace - The workspace.
 * @param tabId - The tab's id.
 * @param groupId - The group's id.
 * @returns The workspace, unchanged if there is no such tab or group, or the tab already is in it.
 */
export function addToGroup(workspace: Workspace, tabId: string, groupId: string): Workspace {
  const tab = tabById(workspace, tabId);
  const group = groupById(workspace, groupId);
  if (!tab || !group || tab.groupId === groupId) return workspace;
  const others = workspace.tabs.filter((other) => other !== tab);
  const last = others.findLastIndex((other) => other.groupId === groupId);
  const tabs = others.toSpliced(last + 1, 0, { ...tab, groupId, pinned: group.pinned });
  return settle({ ...workspace, tabs });
}

/**
 * Takes a tab out of its group. It goes after the group's other tabs.
 *
 * @param workspace - The workspace.
 * @param tabId - The tab's id.
 * @returns The workspace, unchanged if there is no such tab or it is in no group.
 */
export function removeFromGroup(workspace: Workspace, tabId: string): Workspace {
  const from = workspace.tabs.findIndex((tab) => tab.id === tabId);
  const tab = workspace.tabs[from];
  if (tab?.groupId === undefined) return workspace;
  const others = workspace.tabs.toSpliced(from, 1);
  const last = others.findLastIndex((other) => other.groupId === tab.groupId);
  const tabs = others.toSpliced(last < 0 ? from : last + 1, 0, { ...tab, groupId: undefined });
  return settle({ ...workspace, tabs });
}

/**
 * Ends a group. Its tabs stay where they are.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @returns The workspace, unchanged if there is no such group.
 */
export function ungroup(workspace: Workspace, groupId: string): Workspace {
  if (!groupById(workspace, groupId)) return workspace;
  const tabs = workspace.tabs.map((tab) => (tab.groupId === groupId ? { ...tab, groupId: undefined } : tab));
  return { ...workspace, tabs, groups: workspace.groups.filter((group) => group.id !== groupId) };
}

/**
 * Closes a group with all of its tabs.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @returns The workspace, unchanged if there is no such group.
 */
export function closeGroup(workspace: Workspace, groupId: string): Workspace {
  return closeTabs(workspace, (tab) => tab.groupId === groupId);
}

/**
 * Gives a group another name.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @param name - The new name. Spaces around it are dropped. An empty name keeps the old one.
 * @returns The workspace, unchanged if there is no such group or the name stays the same.
 */
export function renameGroup(workspace: Workspace, groupId: string, name: string): Workspace {
  const trimmed = name.trim();
  return trimmed === "" ? workspace : changeGroup(workspace, groupId, { name: trimmed });
}

/**
 * Gives a group another colour.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @param color - The new colour.
 * @returns The workspace, unchanged if there is no such group or the colour stays the same.
 */
export function setGroupColor(workspace: Workspace, groupId: string, color: GroupColor): Workspace {
  return changeGroup(workspace, groupId, { color });
}

/**
 * Collapses a group to its chip, or opens it again. If the tab in front is in the group, the
 * nearest tab outside it comes to the front. A group can't collapse when it holds the tab in
 * front and no other tab can come to the front.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @param collapsed - Whether it is to be collapsed.
 * @returns The workspace, unchanged if there is no such group, it already is as asked, or it can't collapse.
 */
export function setGroupCollapsed(workspace: Workspace, groupId: string, collapsed: boolean): Workspace {
  const group = groupById(workspace, groupId);
  if (!group || group.collapsed === collapsed) return workspace;
  const changed = changeGroup(workspace, groupId, { collapsed });
  const active = workspace.activeId === null ? undefined : tabById(workspace, workspace.activeId);
  if (!collapsed || active?.groupId !== groupId) return changed;
  const next = nearestShown(changed, workspace.tabs.indexOf(active), (tab) => tab.groupId !== groupId);
  return next ? { ...changed, activeId: next.id } : workspace;
}

/**
 * Pins a group with its tabs, or unpins it. A pinned group goes to the end of the pinned tabs,
 * an unpinned one to the start of the others.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @param pinned - Whether it is to be pinned.
 * @returns The workspace, unchanged if there is no such group or it already is as asked.
 */
export function setGroupPinned(workspace: Workspace, groupId: string, pinned: boolean): Workspace {
  const group = groupById(workspace, groupId);
  if (!group || group.pinned === pinned) return workspace;
  const members = tabsOfGroup(workspace, groupId).map((tab) => ({ ...tab, pinned }));
  const others = workspace.tabs.filter((tab) => tab.groupId !== groupId);
  const tabs = others.toSpliced(pinnedCount(others), 0, ...members);
  return { ...changeGroup(workspace, groupId, { pinned }), tabs };
}

/**
 * Moves a group with its tabs to another place in its section, pinned or not, never into another group.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @param index - The new place of its first tab among all tabs. A place outside its section is
 *   moved to the nearest end. A place inside another group is moved past the group.
 * @returns The workspace, unchanged if there is no such group or it stays where it is.
 */
export function moveGroup(workspace: Workspace, groupId: string, index: number): Workspace {
  const group = groupById(workspace, groupId);
  const members = tabsOfGroup(workspace, groupId);
  const first = members[0];
  if (!group || !first) return workspace;
  const from = workspace.tabs.indexOf(first);
  const others = workspace.tabs.filter((tab) => tab.groupId !== groupId);
  const [start, end] = sectionOf(others, group.pinned);
  const clamped = Math.min(Math.max(Math.trunc(index), start), end);
  if (Number.isNaN(clamped)) return workspace;
  const to = pastGroups(others, clamped, clamped > from);
  if (to === from) return workspace;
  return { ...workspace, tabs: others.toSpliced(to, 0, ...members) };
}

/**
 * Returns the number for the name of a new group, such as 2 for `Group 2`: one more than the
 * number of groups, or the next number above that no group's name ends in.
 *
 * @param workspace - The workspace.
 * @returns The number.
 */
export function nextGroupNumber(workspace: Workspace): number {
  const taken = new Set(workspace.groups.map(({ name }) => /(\d+)$/.exec(name)?.[1]));
  let number = workspace.groups.length + 1;
  while (taken.has(String(number))) number++;
  return number;
}

/**
 * Changes a group.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @param changes - What changes.
 * @returns The workspace, unchanged if there is no such group or nothing changes.
 */
function changeGroup(
  workspace: Workspace,
  groupId: string,
  changes: Partial<Pick<TabGroup, "name" | "color" | "pinned" | "collapsed">>,
): Workspace {
  const group = groupById(workspace, groupId);
  const changed: TabGroup | undefined = group && { ...group, ...changes };
  if (!group || !changed || GROUP_KEYS.every((key) => changed[key] === group[key])) return workspace;
  return { ...workspace, groups: workspace.groups.map((other) => (other === group ? changed : other)) };
}
