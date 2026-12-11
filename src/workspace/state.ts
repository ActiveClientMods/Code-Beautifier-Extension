/**
 * Where the file of a tab is read from.
 *
 * - `url`: the address of a local file, read again whenever the workspace opens.
 * - `handle`: a file picked or dropped in Edge or Chrome. Its handle is kept in the browser under the key.
 * - `session`: a file picked or dropped where neither is possible. It lasts until the page closes.
 */
export type TabLocation =
  | { readonly kind: "url"; readonly url: string }
  | { readonly kind: "handle"; readonly key: string }
  | { readonly kind: "session" }

/** A tab of the workspace, which shows one file. */
export interface Tab {
  /** Tells the tab apart from the others, also when two tabs show the same file. */
  readonly id: string
  /** The name of the file, such as `invoice.xml`. */
  readonly name: string
  /** The name the tab was given instead, if it was renamed. */
  readonly label?: string
  readonly location: TabLocation
  /** Whether the tab is pinned. Pinned tabs come first. */
  readonly pinned: boolean
  /** The group the tab is in, if any. */
  readonly groupId?: string
}

/** The colours a group can have, in the order new groups take them. */
export const GROUP_COLORS = ["blue", "red", "yellow", "green", "pink", "purple", "cyan", "grey"] as const

/** The colour of a group. */
export type GroupColor = (typeof GROUP_COLORS)[number]

/** A named group of tabs, which stay next to each other. */
export interface TabGroup {
  readonly id: string
  readonly name: string
  readonly color: GroupColor
  /** Whether the group is pinned, and so are its tabs. */
  readonly pinned: boolean
  /** Whether only the group's chip is shown, without its tabs. */
  readonly collapsed: boolean
}

/** What a group has besides its id. */
const GROUP_KEYS = ["name", "color", "pinned", "collapsed"] as const

/**
 * The tabs of the workspace, their groups, and which tab is in front.
 *
 * @remarks
 * Every change keeps these rules: pinned tabs come first, the tabs of a group are next to each
 * other, a group's tabs are pinned when it is and only then, every group has a tab, and the
 * tab in front is never hidden in a collapsed group.
 */
export interface Workspace {
  /** The tabs in order, the pinned ones first. */
  readonly tabs: readonly Tab[]
  /** The groups, in the order they were made. */
  readonly groups: readonly TabGroup[]
  /** The tab in front, or null if there are no tabs. */
  readonly activeId: string | null
}

/** A workspace without tabs. */
export const EMPTY_WORKSPACE: Workspace = { tabs: [], groups: [], activeId: null }

/**
 * Returns a tab by its id.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @returns The tab, or undefined if there is none with that id.
 */
export function tabById(workspace: Workspace, id: string): Tab | undefined {
  return workspace.tabs.find((tab) => tab.id === id)
}

/**
 * Returns a group by its id.
 *
 * @param workspace - The workspace.
 * @param id - The group's id.
 * @returns The group, or undefined if there is none with that id.
 */
export function groupById(workspace: Workspace, id: string): TabGroup | undefined {
  return workspace.groups.find((group) => group.id === id)
}

/**
 * Returns the tabs of a group.
 *
 * @param workspace - The workspace.
 * @param id - The group's id.
 * @returns The tabs, in order.
 */
export function tabsOfGroup(workspace: Workspace, id: string): Tab[] {
  return workspace.tabs.filter((tab) => tab.groupId === id)
}

/**
 * Returns the tabs that show the file at an address.
 *
 * @param workspace - The workspace.
 * @param url - The address of the file.
 * @returns The tabs, in order.
 */
export function tabsAt(workspace: Workspace, url: string): Tab[] {
  return workspace.tabs.filter(({ location }) => location.kind === "url" && location.url === url)
}

/**
 * Tells whether a tab is hidden in a collapsed group.
 *
 * @param workspace - The workspace.
 * @param tab - The tab.
 * @returns Whether it is.
 */
export function isHidden(workspace: Workspace, tab: Tab): boolean {
  return tab.groupId !== undefined && groupById(workspace, tab.groupId)?.collapsed === true
}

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
  if (tabById(workspace, tab.id)) return activate ? activateTab(workspace, tab.id) : workspace
  const added: Tab = tab.groupId === undefined ? tab : { ...tab, groupId: undefined }
  const index = tab.pinned ? pinnedCount(workspace.tabs) : workspace.tabs.length
  const tabs = workspace.tabs.toSpliced(index, 0, added)
  return { ...workspace, tabs, activeId: activate || workspace.activeId === null ? tab.id : workspace.activeId }
}

/**
 * Brings a tab to the front, and opens its group if it was collapsed.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @returns The workspace, unchanged if there is no such tab or it is already in front.
 */
export function activateTab(workspace: Workspace, id: string): Workspace {
  if (workspace.activeId === id || !tabById(workspace, id)) return workspace
  return settle({ ...workspace, activeId: id })
}

/**
 * Closes a tab. If it was in front, the tab to its right comes to the front, or else the one to its left.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @returns The workspace without the tab, unchanged if there is no such tab.
 */
export function closeTab(workspace: Workspace, id: string): Workspace {
  return closeTabs(workspace, (tab) => tab.id === id)
}

/**
 * Closes the tabs that are not pinned, except one, which comes to the front.
 *
 * @param workspace - The workspace.
 * @param id - The tab to keep.
 * @returns The workspace, unchanged if there is no such tab.
 */
export function closeOtherTabs(workspace: Workspace, id: string): Workspace {
  if (!tabById(workspace, id)) return workspace
  return activateTab(
    closeTabs(workspace, (tab) => tab.id !== id && !tab.pinned),
    id,
  )
}

/**
 * Closes the tabs to the right of one that are not pinned. If the tab in front is closed, that one comes to the front.
 *
 * @param workspace - The workspace.
 * @param id - The tab whose right side is closed.
 * @returns The workspace, unchanged if there is no such tab.
 */
export function closeTabsToTheRight(workspace: Workspace, id: string): Workspace {
  const index = workspace.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return workspace
  const right = new Set(workspace.tabs.slice(index + 1).filter((tab) => !tab.pinned))
  const closed = closeTabs(workspace, (tab) => right.has(tab))
  return closed.activeId === workspace.activeId ? closed : activateTab(closed, id)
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
  const before = tabById(workspace, id)
  if (!before || before.pinned === pinned) return workspace
  const ungrouped = removeFromGroup(workspace, id)
  const tab = tabById(ungrouped, id) ?? before
  const others = ungrouped.tabs.filter((other) => other !== tab)
  const tabs = others.toSpliced(pinnedCount(others), 0, { ...tab, pinned })
  return { ...ungrouped, tabs }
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
  const from = workspace.tabs.findIndex((tab) => tab.id === id)
  const tab = workspace.tabs[from]
  if (!tab) return workspace
  const others = workspace.tabs.toSpliced(from, 1)
  const first = tab.groupId === undefined ? -1 : others.findIndex((other) => other.groupId === tab.groupId)
  const [start, end] =
    first < 0
      ? sectionOf(others, tab.pinned)
      : [first, others.findLastIndex((other) => other.groupId === tab.groupId) + 1]
  let to = Math.min(Math.max(Math.trunc(index), start), end)
  if (Number.isNaN(to)) return workspace
  if (first < 0) to = pastGroups(others, to, to > from)
  if (to === from) return workspace
  return { ...workspace, tabs: others.toSpliced(to, 0, tab) }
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
  const tab = tabById(workspace, id)
  if (!tab) return workspace
  const trimmed = label.trim()
  const next = trimmed === "" || trimmed === tab.name ? undefined : trimmed
  if (next === tab.label) return workspace
  return replaceTab(workspace, tab, { ...tab, label: next })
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
  const tab = tabById(workspace, id)
  if (!tab) return workspace
  return replaceTab(workspace, tab, { ...tab, name, location })
}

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
  if (!tabById(workspace, tabId) || groupById(workspace, groupId)) return workspace
  const ungrouped = removeFromGroup(workspace, tabId)
  const tab = tabById(ungrouped, tabId)
  if (!tab) return workspace
  const used = new Set(ungrouped.groups.map(({ color }) => color))
  const color =
    GROUP_COLORS.find((each) => !used.has(each)) ??
    GROUP_COLORS[ungrouped.groups.length % GROUP_COLORS.length] ??
    "blue"
  const group: TabGroup = { id: groupId, name: name.trim(), color, pinned: tab.pinned, collapsed: false }
  return { ...replaceTab(ungrouped, tab, { ...tab, groupId }), groups: [...ungrouped.groups, group] }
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
  const tab = tabById(workspace, tabId)
  const group = groupById(workspace, groupId)
  if (!tab || !group || tab.groupId === groupId) return workspace
  const others = workspace.tabs.filter((other) => other !== tab)
  const last = others.findLastIndex((other) => other.groupId === groupId)
  const tabs = others.toSpliced(last + 1, 0, { ...tab, groupId, pinned: group.pinned })
  return settle({ ...workspace, tabs })
}

/**
 * Takes a tab out of its group. It goes after the group's other tabs.
 *
 * @param workspace - The workspace.
 * @param tabId - The tab's id.
 * @returns The workspace, unchanged if there is no such tab or it is in no group.
 */
export function removeFromGroup(workspace: Workspace, tabId: string): Workspace {
  const from = workspace.tabs.findIndex((tab) => tab.id === tabId)
  const tab = workspace.tabs[from]
  if (tab?.groupId === undefined) return workspace
  const others = workspace.tabs.toSpliced(from, 1)
  const last = others.findLastIndex((other) => other.groupId === tab.groupId)
  const tabs = others.toSpliced(last < 0 ? from : last + 1, 0, { ...tab, groupId: undefined })
  return settle({ ...workspace, tabs })
}

/**
 * Ends a group. Its tabs stay where they are.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @returns The workspace, unchanged if there is no such group.
 */
export function ungroup(workspace: Workspace, groupId: string): Workspace {
  if (!groupById(workspace, groupId)) return workspace
  const tabs = workspace.tabs.map((tab) => (tab.groupId === groupId ? { ...tab, groupId: undefined } : tab))
  return { ...workspace, tabs, groups: workspace.groups.filter((group) => group.id !== groupId) }
}

/**
 * Closes a group with all of its tabs.
 *
 * @param workspace - The workspace.
 * @param groupId - The group's id.
 * @returns The workspace, unchanged if there is no such group.
 */
export function closeGroup(workspace: Workspace, groupId: string): Workspace {
  return closeTabs(workspace, (tab) => tab.groupId === groupId)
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
  const trimmed = name.trim()
  return trimmed === "" ? workspace : changeGroup(workspace, groupId, { name: trimmed })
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
  return changeGroup(workspace, groupId, { color })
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
  const group = groupById(workspace, groupId)
  if (!group || group.collapsed === collapsed) return workspace
  const changed = changeGroup(workspace, groupId, { collapsed })
  const active = workspace.activeId === null ? undefined : tabById(workspace, workspace.activeId)
  if (!collapsed || active?.groupId !== groupId) return changed
  const next = nearestShown(changed, workspace.tabs.indexOf(active), (tab) => tab.groupId !== groupId)
  return next ? { ...changed, activeId: next.id } : workspace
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
  const group = groupById(workspace, groupId)
  if (!group || group.pinned === pinned) return workspace
  const members = tabsOfGroup(workspace, groupId).map((tab) => ({ ...tab, pinned }))
  const others = workspace.tabs.filter((tab) => tab.groupId !== groupId)
  const tabs = others.toSpliced(pinnedCount(others), 0, ...members)
  return { ...changeGroup(workspace, groupId, { pinned }), tabs }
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
  const group = groupById(workspace, groupId)
  const members = tabsOfGroup(workspace, groupId)
  const first = members[0]
  if (!group || !first) return workspace
  const from = workspace.tabs.indexOf(first)
  const others = workspace.tabs.filter((tab) => tab.groupId !== groupId)
  const [start, end] = sectionOf(others, group.pinned)
  const clamped = Math.min(Math.max(Math.trunc(index), start), end)
  if (Number.isNaN(clamped)) return workspace
  const to = pastGroups(others, clamped, clamped > from)
  if (to === from) return workspace
  return { ...workspace, tabs: others.toSpliced(to, 0, ...members) }
}

/**
 * Returns the number for the name of a new group, such as 2 for `Group 2`: one more than the
 * number of groups, or the next number above that no group's name ends in.
 *
 * @param workspace - The workspace.
 * @returns The number.
 */
export function nextGroupNumber(workspace: Workspace): number {
  const taken = new Set(workspace.groups.map(({ name }) => /(\d+)$/.exec(name)?.[1]))
  let number = workspace.groups.length + 1
  while (taken.has(String(number))) number++
  return number
}

/**
 * Makes a workspace keep the rules of {@link Workspace}, such as one read from storage: tabs
 * of unknown groups leave them, a group's tabs take its pin, pinned tabs come first, a group's
 * tabs move to where its first tab is, empty groups go, and the group of the tab in front opens.
 *
 * @param workspace - The workspace.
 * @returns The workspace that keeps the rules, unchanged if it already did.
 */
export function repairWorkspace(workspace: Workspace): Workspace {
  const groups = new Map(workspace.groups.map((group) => [group.id, group]))
  const fixed = workspace.tabs.map((tab) => {
    if (tab.groupId === undefined) return tab
    const group = groups.get(tab.groupId)
    if (!group) return { ...tab, groupId: undefined }
    return tab.pinned === group.pinned ? tab : { ...tab, pinned: group.pinned }
  })
  const sorted = [...fixed.filter((tab) => tab.pinned), ...fixed.filter((tab) => !tab.pinned)]
  const tabs = sorted.flatMap((tab, index) => {
    if (tab.groupId === undefined) return [tab]
    const firstIndex = sorted.findIndex((other) => other.groupId === tab.groupId)
    return firstIndex === index ? sorted.filter((other) => other.groupId === tab.groupId) : []
  })
  const unchanged = tabs.every((tab, index) => tab === workspace.tabs[index])
  return settle(unchanged ? workspace : { ...workspace, tabs })
}

/**
 * Returns what each tab shows as its name. Tabs with the same name add the folder of their
 * file, and tabs that still have the same name are numbered.
 *
 * @param tabs - The tabs, in order.
 * @returns The name of each tab, by its id.
 */
export function tabLabels(tabs: readonly Tab[]): Map<string, string> {
  const names = tabs.map((tab) => tab.label ?? tab.name)
  const withFolders = tabs.map((tab, index) => {
    const name = names[index] ?? tab.name
    const folder = tab.label === undefined ? folderOf(tab.location) : undefined
    const isShared = names.filter((other) => other === name).length > 1
    return isShared && folder ? `${name} · ${folder}` : name
  })
  const seen = new Map<string, number>()
  return new Map(
    tabs.map((tab, index) => {
      const label = withFolders[index] ?? tab.name
      const count = (seen.get(label) ?? 0) + 1
      seen.set(label, count)
      return [tab.id, count === 1 ? label : `${label} (${String(count)})`]
    }),
  )
}

/**
 * Closes the tabs that match, and the groups left without tabs. If the tab in front is closed,
 * the first tab left to its right comes to the front, or else the nearest one to its left.
 * Tabs that are not hidden in a collapsed group come first.
 *
 * @param workspace - The workspace.
 * @param isClosed - Tells whether a tab is closed.
 * @returns The workspace, unchanged if no tab matches.
 */
function closeTabs(workspace: Workspace, isClosed: (tab: Tab) => boolean): Workspace {
  const tabs = workspace.tabs.filter((tab) => !isClosed(tab))
  if (tabs.length === workspace.tabs.length) return workspace
  if (tabs.some((tab) => tab.id === workspace.activeId)) return settle({ ...workspace, tabs })
  const activeIndex = workspace.tabs.findIndex((tab) => tab.id === workspace.activeId)
  const kept = new Set(tabs)
  const next =
    nearestShown(workspace, activeIndex, (tab) => kept.has(tab)) ??
    nearestTab(workspace.tabs, activeIndex, (tab) => kept.has(tab))
  return settle({ ...workspace, tabs, activeId: next?.id ?? null })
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
function nearestShown(workspace: Workspace, index: number, matches: (tab: Tab) => boolean): Tab | undefined {
  return nearestTab(workspace.tabs, index, (tab) => matches(tab) && !isHidden(workspace, tab))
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
  return tabs.slice(index + 1).find(matches) ?? tabs.slice(0, Math.max(index, 0)).findLast(matches)
}

/**
 * Drops the groups that have no tabs left, and opens the group of the tab in front if it is collapsed.
 *
 * @param workspace - The workspace.
 * @returns The workspace, unchanged if it needs neither.
 */
function settle(workspace: Workspace): Workspace {
  const used = new Set(workspace.tabs.map((tab) => tab.groupId))
  const activeGroup = workspace.activeId === null ? undefined : tabById(workspace, workspace.activeId)?.groupId
  const opens = (group: TabGroup): boolean => group.id === activeGroup && group.collapsed
  if (!workspace.groups.some((group) => !used.has(group.id) || opens(group))) return workspace
  const groups = workspace.groups
    .filter((group) => used.has(group.id))
    .map((group) => (opens(group) ? { ...group, collapsed: false } : group))
  return { ...workspace, groups }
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
  const group = groupById(workspace, groupId)
  const changed: TabGroup | undefined = group && { ...group, ...changes }
  if (!group || !changed || GROUP_KEYS.every((key) => changed[key] === group[key])) return workspace
  return { ...workspace, groups: workspace.groups.map((other) => (other === group ? changed : other)) }
}

/**
 * Puts a changed tab in place of the tab it was.
 *
 * @param workspace - The workspace.
 * @param tab - The tab as it was.
 * @param changed - The tab as it is now.
 * @returns The workspace with the changed tab.
 */
function replaceTab(workspace: Workspace, tab: Tab, changed: Tab): Workspace {
  return { ...workspace, tabs: workspace.tabs.map((other) => (other === tab ? changed : other)) }
}

/**
 * Returns where a tab or group of a section may be put among the other tabs.
 *
 * @param others - The other tabs, in order.
 * @param pinned - Whether the section is the pinned one.
 * @returns The first and the last place.
 */
function sectionOf(others: readonly Tab[], pinned: boolean): [number, number] {
  const count = pinnedCount(others)
  return pinned ? [0, count] : [count, others.length]
}

/**
 * Moves a place that lies inside a group to the end of the group the move goes towards.
 *
 * @param others - The other tabs, in order.
 * @param index - The place, before the tab at this index.
 * @param forward - Whether the move goes to the right, so the place moves past the group's last tab.
 * @returns The place.
 */
function pastGroups(others: readonly Tab[], index: number, forward: boolean): number {
  const groupId = others[index]?.groupId
  if (groupId === undefined || others[index - 1]?.groupId !== groupId) return index
  return forward
    ? others.findLastIndex((tab) => tab.groupId === groupId) + 1
    : others.findIndex((tab) => tab.groupId === groupId)
}

/**
 * Counts the pinned tabs, which come first.
 *
 * @param tabs - The tabs, in order.
 * @returns How many are pinned.
 */
function pinnedCount(tabs: readonly Tab[]): number {
  const index = tabs.findIndex((tab) => !tab.pinned)
  return index < 0 ? tabs.length : index
}

/**
 * Returns the name of the folder a tab's file is in.
 *
 * @param location - Where the file is read from.
 * @returns The folder's name, or undefined if the file has no address.
 */
function folderOf(location: TabLocation): string | undefined {
  if (location.kind !== "url") return undefined
  const segments = location.url.split(/[?#]/)[0]?.split("/") ?? []
  const folder = segments.at(-2)
  if (!folder || folder === "file:") return undefined
  try {
    return decodeURIComponent(folder)
  } catch {
    return folder
  }
}
