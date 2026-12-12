/**
 * Keeps the rules of a workspace after a change: closing tabs with what depends on them,
 * dropping empty groups, and finding where tabs may go.
 *
 * @packageDocumentation
 */

import { comparisonOf, isHidden, type Tab, tabById, type TabGroup, type Workspace } from "./workspace";

/**
 * Makes a workspace keep the rules of {@link Workspace}, such as one read from storage:
 * comparisons of missing files close, tabs of unknown groups leave them, a group's tabs take
 * its pin, pinned tabs come first, a group's tabs move to where its first tab is, empty groups
 * go, and the group of the tab in front opens.
 *
 * @param input - The workspace.
 * @returns The workspace that keeps the rules, unchanged if it already did.
 */
export function repairWorkspace(input: Workspace): Workspace {
  const files = new Set(input.tabs.filter((tab) => !comparisonOf(tab)).map((tab) => tab.id));
  const workspace = closeTabs(input, (tab) => {
    const comparison = comparisonOf(tab);
    if (!comparison) return false;
    const { leftId, rightId } = comparison;
    return leftId === rightId || !files.has(leftId) || !files.has(rightId);
  });
  const groups = new Map(workspace.groups.map((group) => [group.id, group]));
  const fixed = workspace.tabs.map((tab) => {
    if (tab.groupId === undefined) return tab;
    const group = groups.get(tab.groupId);
    if (!group) return { ...tab, groupId: undefined };
    return tab.pinned === group.pinned ? tab : { ...tab, pinned: group.pinned };
  });
  const sorted = [...fixed.filter((tab) => tab.pinned), ...fixed.filter((tab) => !tab.pinned)];
  const tabs = sorted.flatMap((tab, index) => {
    if (tab.groupId === undefined) return [tab];
    const firstIndex = sorted.findIndex((other) => other.groupId === tab.groupId);
    return firstIndex === index ? sorted.filter((other) => other.groupId === tab.groupId) : [];
  });
  const unchanged = tabs.every((tab, index) => tab === workspace.tabs[index]);
  return settle(unchanged ? workspace : { ...workspace, tabs });
}

/**
 * Closes the tabs that match, the comparisons of their files, and the groups left without tabs.
 * If the tab in front is closed, the first tab left to its right comes to the front, or else the
 * nearest one to its left. Tabs that are not hidden in a collapsed group come first.
 *
 * @param workspace - The workspace.
 * @param isClosed - Tells whether a tab is closed.
 * @returns The workspace, unchanged if no tab matches.
 */
export function closeTabs(workspace: Workspace, isClosed: (tab: Tab) => boolean): Workspace {
  const closed = new Set(workspace.tabs.filter(isClosed).map((tab) => tab.id));
  const closes = (tab: Tab): boolean => {
    const comparison = comparisonOf(tab);
    return (
      closed.has(tab.id) ||
      (comparison !== undefined && (closed.has(comparison.leftId) || closed.has(comparison.rightId)))
    );
  };
  const tabs = workspace.tabs.filter((tab) => !closes(tab));
  if (tabs.length === workspace.tabs.length) return workspace;
  if (tabs.some((tab) => tab.id === workspace.activeId)) return settle({ ...workspace, tabs });
  const activeIndex = workspace.tabs.findIndex((tab) => tab.id === workspace.activeId);
  const kept = new Set(tabs);
  const next =
    nearestShown(workspace, activeIndex, (tab) => kept.has(tab)) ??
    nearestTab(workspace.tabs, activeIndex, (tab) => kept.has(tab));
  return settle({ ...workspace, tabs, activeId: next?.id ?? null });
}

/**
 * Finds the nearest tab that matches and is not hidden in a collapsed group: the first one to
 * the right of a place, or else the nearest one to its left.
 *
 * @param workspace - The workspace, whose groups tell which tabs are hidden.
 * @param index - The place.
 * @param matches - Tells whether a tab may be chosen.
 * @returns The tab, or undefined if none matches.
 */
export function nearestShown(workspace: Workspace, index: number, matches: (tab: Tab) => boolean): Tab | undefined {
  return nearestTab(workspace.tabs, index, (tab) => matches(tab) && !isHidden(workspace, tab));
}

/**
 * Finds the nearest tab that matches: the first one to the right of a place, or else the nearest one to its left.
 *
 * @param tabs - The tabs, in order.
 * @param index - The place.
 * @param matches - Tells whether a tab may be chosen.
 * @returns The tab, or undefined if none matches.
 */
function nearestTab(tabs: readonly Tab[], index: number, matches: (tab: Tab) => boolean): Tab | undefined {
  return tabs.slice(index + 1).find(matches) ?? tabs.slice(0, Math.max(index, 0)).findLast(matches);
}

/**
 * Drops the groups that have no tabs left, and opens the group of the tab in front if it is collapsed.
 *
 * @param workspace - The workspace.
 * @returns The workspace, unchanged if it needs neither.
 */
export function settle(workspace: Workspace): Workspace {
  const used = new Set(workspace.tabs.map((tab) => tab.groupId));
  const activeGroup = workspace.activeId === null ? undefined : tabById(workspace, workspace.activeId)?.groupId;
  const opens = (group: TabGroup): boolean => group.id === activeGroup && group.collapsed;
  if (!workspace.groups.some((group) => !used.has(group.id) || opens(group))) return workspace;
  const groups = workspace.groups
    .filter((group) => used.has(group.id))
    .map((group) => (opens(group) ? { ...group, collapsed: false } : group));
  return { ...workspace, groups };
}

/**
 * Puts a changed tab in place of the tab it was.
 *
 * @param workspace - The workspace.
 * @param tab - The tab as it was.
 * @param changed - The tab as it is now.
 * @returns The workspace with the changed tab.
 */
export function replaceTab(workspace: Workspace, tab: Tab, changed: Tab): Workspace {
  return { ...workspace, tabs: workspace.tabs.map((other) => (other === tab ? changed : other)) };
}

/**
 * Returns where a tab or group of a section may be put among the other tabs.
 *
 * @param others - The other tabs, in order.
 * @param pinned - Whether the section is the pinned one.
 * @returns The first and the last place.
 */
export function sectionOf(others: readonly Tab[], pinned: boolean): [number, number] {
  const count = pinnedCount(others);
  return pinned ? [0, count] : [count, others.length];
}

/**
 * Moves a place that lies inside a group to the end of the group the move goes towards.
 *
 * @param others - The other tabs, in order.
 * @param index - The place, before the tab at this index.
 * @param forward - Whether the move goes to the right, so the place moves past the group's last tab.
 * @returns The place.
 */
export function pastGroups(others: readonly Tab[], index: number, forward: boolean): number {
  const groupId = others[index]?.groupId;
  if (groupId === undefined || others[index - 1]?.groupId !== groupId) return index;
  return forward
    ? others.findLastIndex((tab) => tab.groupId === groupId) + 1
    : others.findIndex((tab) => tab.groupId === groupId);
}

/**
 * Counts the pinned tabs, which come first.
 *
 * @param tabs - The tabs, in order.
 * @returns How many are pinned.
 */
export function pinnedCount(tabs: readonly Tab[]): number {
  const index = tabs.findIndex((tab) => !tab.pinned);
  return index < 0 ? tabs.length : index;
}
