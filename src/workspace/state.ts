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
}

/** The tabs of the workspace and which one is in front. */
export interface Workspace {
  /** The tabs in order, the pinned ones first. */
  readonly tabs: readonly Tab[]
  /** The tab in front, or null if there are no tabs. */
  readonly activeId: string | null
}

/** A workspace without tabs. */
export const EMPTY_WORKSPACE: Workspace = { tabs: [], activeId: null }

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
 * Adds a tab at the end of its section: after the other pinned tabs if it is pinned, after
 * every tab otherwise.
 *
 * @param workspace - The workspace.
 * @param tab - The new tab. A tab with the same id is not added again.
 * @param activate - Whether the new tab comes to the front.
 * @returns The workspace with the tab.
 */
export function openTab(workspace: Workspace, tab: Tab, activate = true): Workspace {
  if (tabById(workspace, tab.id)) return activate ? activateTab(workspace, tab.id) : workspace
  const index = tab.pinned ? pinnedCount(workspace.tabs) : workspace.tabs.length
  const tabs = workspace.tabs.toSpliced(index, 0, tab)
  return { tabs, activeId: activate || workspace.activeId === null ? tab.id : workspace.activeId }
}

/**
 * Brings a tab to the front.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @returns The workspace, unchanged if there is no such tab or it is already in front.
 */
export function activateTab(workspace: Workspace, id: string): Workspace {
  if (workspace.activeId === id || !tabById(workspace, id)) return workspace
  return { ...workspace, activeId: id }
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
 * the start of the others, so it moves as little as it can.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @param pinned - Whether it is to be pinned.
 * @returns The workspace, unchanged if there is no such tab or it already is as asked.
 */
export function setPinned(workspace: Workspace, id: string, pinned: boolean): Workspace {
  const tab = tabById(workspace, id)
  if (!tab || tab.pinned === pinned) return workspace
  const others = workspace.tabs.filter((other) => other !== tab)
  const tabs = others.toSpliced(pinnedCount(others), 0, { ...tab, pinned })
  return { ...workspace, tabs }
}

/**
 * Moves a tab to another place among the tabs of its section, pinned or not.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @param index - Its new place among all tabs. A place outside its section is moved to the
 *   nearest end of the section.
 * @returns The workspace, unchanged if there is no such tab or it stays where it is.
 */
export function moveTab(workspace: Workspace, id: string, index: number): Workspace {
  const from = workspace.tabs.findIndex((tab) => tab.id === id)
  const tab = workspace.tabs[from]
  if (!tab) return workspace
  const pinned = pinnedCount(workspace.tabs)
  const [first, last] = tab.pinned ? [0, pinned - 1] : [pinned, workspace.tabs.length - 1]
  const to = Math.min(Math.max(Math.trunc(index), first), last)
  if (Number.isNaN(to) || to === from) return workspace
  const tabs = workspace.tabs.toSpliced(from, 1).toSpliced(to, 0, tab)
  return { ...workspace, tabs }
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
  const renamed: Tab = { ...tab, label: next }
  return { ...workspace, tabs: workspace.tabs.map((other) => (other === tab ? renamed : other)) }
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
  const replaced: Tab = { ...tab, name, location }
  return { ...workspace, tabs: workspace.tabs.map((other) => (other === tab ? replaced : other)) }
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
 * Closes the tabs that match. If the tab in front is closed, the first tab left to its right
 * comes to the front, or else the nearest one to its left.
 *
 * @param workspace - The workspace.
 * @param isClosed - Tells whether a tab is closed.
 * @returns The workspace, unchanged if no tab matches.
 */
function closeTabs(workspace: Workspace, isClosed: (tab: Tab) => boolean): Workspace {
  const tabs = workspace.tabs.filter((tab) => !isClosed(tab))
  if (tabs.length === workspace.tabs.length) return workspace
  if (tabs.some((tab) => tab.id === workspace.activeId)) return { ...workspace, tabs }
  const activeIndex = workspace.tabs.findIndex((tab) => tab.id === workspace.activeId)
  const kept = new Set(tabs)
  const right = workspace.tabs.slice(activeIndex + 1).find((tab) => kept.has(tab))
  const left = workspace.tabs.slice(0, Math.max(activeIndex, 0)).findLast((tab) => kept.has(tab))
  return { tabs, activeId: (right ?? left)?.id ?? null }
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
