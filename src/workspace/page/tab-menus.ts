/**
 * The menus of a tab, of a group, and of the files a tab can be compared with. Each entry
 * changes the tabs through the actions it is given, with the tabs as they are when it is chosen.
 *
 * @packageDocumentation
 */
import { m } from "../../paraglide/messages";
import type { MenuEntry } from "../../view/components/menu";
import { openComparison } from "../state/comparisons";
import {
  addToGroup,
  closeGroup,
  createGroup,
  nextGroupNumber,
  removeFromGroup,
  setGroupCollapsed,
  setGroupColor,
  setGroupPinned,
  ungroup,
} from "../state/groups";
import { tabLabels } from "../state/labels";
import { closeOtherTabs, closeTab, closeTabsToTheRight, setPinned } from "../state/tabs";
import {
  comparisonOf,
  GROUP_COLORS,
  groupById,
  type GroupColor,
  type Tab,
  type TabGroup,
  type Workspace,
} from "../state/workspace";
import { ACTION, groupColorAction } from "../../view/actions";

/** What the entries of the menus ask the page to do. */
export interface MenuActions {
  /** Changes the tabs, given how they are when the entry is chosen. */
  readonly change: (next: (workspace: Workspace) => Workspace) => void;
  /** Lets the user rename a tab in place. */
  readonly rename: (id: string) => void;
  /** Lets the user rename a group in place. */
  readonly renameGroup: (groupId: string) => void;
  /** Reads a tab's file again from disk. */
  readonly reload: (id: string) => void;
  /** Opens the menu of the files a tab can be compared with. */
  readonly openCompareMenu: (tab: Tab) => void;
  /** Opens the menu of a group. */
  readonly openGroupMenu: (groupId: string) => void;
  /** Opens a file in a browser tab of its own. */
  readonly openInOwnTab: (url: string) => void;
}

/** Returns what each colour of a group is called. */
const COLOR_LABELS: Readonly<Record<GroupColor, () => string>> = {
  blue: m.colorBlue,
  red: m.colorRed,
  yellow: m.colorYellow,
  green: m.colorGreen,
  pink: m.colorPink,
  purple: m.colorPurple,
  cyan: m.colorCyan,
  grey: m.colorGrey,
};

/**
 * Returns the entries of a tab's menu.
 *
 * @param workspace - The tabs.
 * @param tab - The tab whose menu it is.
 * @param actions - What the entries do.
 * @returns The entries.
 */
export function tabMenuEntries(workspace: Workspace, tab: Tab, actions: MenuActions): MenuEntry[] {
  const { id } = tab;
  const index = workspace.tabs.indexOf(tab);
  const hasOthers = workspace.tabs.some((other) => other !== tab && !other.pinned);
  const hasRight = workspace.tabs.slice(index + 1).some((other) => !other.pinned);
  const change = changeWith(actions);
  return [
    {
      label: tab.pinned ? m.unpinTab() : m.pinTab(),
      action: tab.pinned ? ACTION.unpinTab : ACTION.pinTab,
      icon: "pin",
      onSelect: change((current) => setPinned(current, id, !tab.pinned)),
    },
    {
      label: m.renameTab(),
      action: ACTION.renameTab,
      onSelect: () => {
        actions.rename(id);
      },
    },
    // A response is never asked for again
    ...(tab.location.kind === "response" ? [] : [reloadEntry(id, actions)]),
    ...(tab.location.kind === "url" ? [ownTabEntry(tab.location.url, actions)] : []),
    ...(comparisonOf(tab) ? [] : [compareEntry(workspace, tab, actions)]),
    "separator",
    ...groupEntries(workspace, tab, actions),
    "separator",
    {
      label: m.closeTab(),
      action: ACTION.closeTab,
      icon: "close",
      onSelect: change((current) => closeTab(current, id)),
    },
    {
      label: m.closeOtherTabs(),
      action: ACTION.closeOtherTabs,
      disabled: !hasOthers,
      onSelect: change((current) => closeOtherTabs(current, id)),
    },
    {
      label: m.closeTabsToTheRight(),
      action: ACTION.closeTabsToTheRight,
      disabled: !hasRight,
      onSelect: change((current) => closeTabsToTheRight(current, id)),
    },
  ];
}

/**
 * Returns the entries of the menu that compares a tab's file with the file of another tab.
 *
 * @param workspace - The tabs.
 * @param tab - The tab whose file is compared.
 * @param actions - What the entries do.
 * @returns An entry for each other tab that shows a file.
 */
export function compareMenuEntries(workspace: Workspace, tab: Tab, actions: MenuActions): MenuEntry[] {
  const labels = tabLabels(workspace.tabs);
  const change = changeWith(actions);
  return comparableWith(workspace, tab).map((other) => ({
    label: labels.get(other.id) ?? other.name,
    action: ACTION.compareWithTab,
    onSelect: change((current) => openComparison(current, crypto.randomUUID(), tab.id, other.id)),
  }));
}

/**
 * Returns the entries of a group's menu.
 *
 * @param workspace - The tabs.
 * @param group - The group whose menu it is.
 * @param actions - What the entries do.
 * @returns The entries.
 */
export function groupMenuEntries(workspace: Workspace, group: TabGroup, actions: MenuActions): MenuEntry[] {
  const { id } = group;
  const change = changeWith(actions);
  const cantCollapse = !group.collapsed && setGroupCollapsed(workspace, id, true) === workspace;
  return [
    {
      label: m.renameGroup(),
      action: ACTION.renameGroup,
      onSelect: () => {
        actions.renameGroup(id);
      },
    },
    {
      label: group.collapsed ? m.expandGroup() : m.collapseGroup(),
      action: group.collapsed ? ACTION.expandGroup : ACTION.collapseGroup,
      disabled: cantCollapse,
      onSelect: change((current) => setGroupCollapsed(current, id, !group.collapsed)),
    },
    {
      label: group.pinned ? m.unpinGroup() : m.pinGroup(),
      action: group.pinned ? ACTION.unpinGroup : ACTION.pinGroup,
      icon: "pin",
      onSelect: change((current) => setGroupPinned(current, id, !group.pinned)),
    },
    "separator",
    ...GROUP_COLORS.map((color): MenuEntry => ({
      label: COLOR_LABELS[color](),
      action: groupColorAction(color),
      swatch: color,
      checked: group.color === color,
      onSelect: change((current) => setGroupColor(current, id, color)),
    })),
    "separator",
    { label: m.ungroup(), action: ACTION.ungroup, onSelect: change((current) => ungroup(current, id)) },
    {
      label: m.closeGroup(),
      action: ACTION.closeGroup,
      icon: "close",
      onSelect: change((current) => closeGroup(current, id)),
    },
  ];
}

/**
 * Returns the entry of a tab's menu that opens the menu of the files it can be compared with.
 *
 * @param workspace - The tabs.
 * @param tab - The tab.
 * @param actions - What the entry does.
 * @returns The entry, which can't be chosen when no other tab shows a file.
 */
function compareEntry(workspace: Workspace, tab: Tab, actions: MenuActions): MenuEntry {
  return {
    label: m.compareWith(),
    action: ACTION.compareWith,
    icon: "compare",
    disabled: comparableWith(workspace, tab).length === 0,
    onSelect: () => {
      actions.openCompareMenu(tab);
    },
  };
}

/**
 * Returns the entries of a tab's menu that put it in a group, take it out, or open its group's menu.
 *
 * @param workspace - The tabs.
 * @param tab - The tab.
 * @param actions - What the entries do.
 * @returns The entries.
 */
function groupEntries(workspace: Workspace, tab: Tab, actions: MenuActions): MenuEntry[] {
  const group = tab.groupId === undefined ? undefined : groupById(workspace, tab.groupId);
  const change = changeWith(actions);
  const newGroup: MenuEntry = {
    label: m.addToNewGroup(),
    action: ACTION.addToNewGroup,
    onSelect: () => {
      const groupId = crypto.randomUUID();
      actions.change((current) =>
        createGroup(current, tab.id, groupId, m.newGroupName({ number: nextGroupNumber(current) })),
      );
      actions.renameGroup(groupId);
    },
  };
  const otherGroups = workspace.groups
    .filter((other) => other !== group)
    .map((other): MenuEntry => ({
      label: m.addToGroup({ group: other.name }),
      action: ACTION.addToGroup,
      swatch: other.color,
      onSelect: change((current) => addToGroup(current, tab.id, other.id)),
    }));
  if (!group) return [newGroup, ...otherGroups];
  return [
    newGroup,
    ...otherGroups,
    {
      label: m.removeFromGroup(),
      action: ACTION.removeFromGroup,
      onSelect: change((current) => removeFromGroup(current, tab.id)),
    },
    {
      label: m.groupSettings({ group: group.name }),
      action: ACTION.groupMenu,
      swatch: group.color,
      onSelect: () => {
        actions.openGroupMenu(group.id);
      },
    },
  ];
}

/**
 * Returns the menu entry that reads a tab's file again.
 *
 * @param id - The tab's id.
 * @param actions - What the entry does.
 * @returns The entry.
 */
function reloadEntry(id: string, actions: MenuActions): MenuEntry {
  return {
    label: m.reloadTab(),
    action: ACTION.reloadTab,
    icon: "reset",
    onSelect: () => {
      actions.reload(id);
    },
  };
}

/**
 * Returns the menu entry that opens a file in a browser tab of its own, where it stays even when files open in the workspace.
 *
 * @param url - The file's address.
 * @param actions - What the entry does.
 * @returns The entry.
 */
function ownTabEntry(url: string, actions: MenuActions): MenuEntry {
  return {
    label: m.openInOwnTab(),
    action: ACTION.openInOwnTab,
    icon: "externalLink",
    onSelect: () => {
      actions.openInOwnTab(url);
    },
  };
}

/**
 * Returns the other tabs that show a file, which a tab's file can be compared with.
 *
 * @param workspace - The tabs.
 * @param tab - The tab.
 * @returns The other tabs, without comparisons.
 */
function comparableWith(workspace: Workspace, tab: Tab): Tab[] {
  return workspace.tabs.filter((other) => other !== tab && !comparisonOf(other));
}

/**
 * Makes the handlers of entries that change the tabs.
 *
 * @param actions - What the entries do.
 * @returns A function that turns a change into a handler.
 */
function changeWith(actions: MenuActions): (next: (workspace: Workspace) => Workspace) => () => void {
  return (next) => () => {
    actions.change(next);
  };
}
