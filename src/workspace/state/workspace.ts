/**
 * The tabs of the workspace, their groups and the tab in front, and what can be looked up in them.
 * Every change to them is a pure function in the modules next to this one.
 *
 * @packageDocumentation
 */

import type { CompareLayout } from "../../diff/rows"

/** Whether a comparison compares the formatted text of its files or their source text. */
export type CompareText = "formatted" | "source"

/** A tab that compares the files of two other tabs, and how it shows them. */
export interface Comparison {
  readonly kind: "compare"
  /** The tab whose file is shown on the left, or as removed lines. */
  readonly leftId: string
  /** The tab whose file is shown on the right, or as added lines. */
  readonly rightId: string
  readonly layout: CompareLayout
  readonly text: CompareText
}

/**
 * Where the file of a tab is read from.
 *
 * - `url`: the address of a local file, read again whenever the workspace opens.
 * - `handle`: a file picked or dropped in Edge or Chrome. Its handle is kept in the browser under the key.
 * - `session`: a file picked or dropped where neither is possible. It lasts until the page closes.
 * - `compare`: no file of its own. The tab compares the files of two other tabs.
 */
export type TabLocation =
  | { readonly kind: "url"; readonly url: string }
  | { readonly kind: "handle"; readonly key: string }
  | { readonly kind: "session" }
  | Comparison

/** A tab of the workspace, which shows one file or compares two. */
export interface Tab {
  /** Tells the tab apart from the others, also when two tabs show the same file. */
  readonly id: string
  /** The name of the file, such as `invoice.xml`. A comparison has the names of both files. */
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

/**
 * The tabs of the workspace, their groups, and which tab is in front.
 *
 * @remarks
 * Every change keeps these rules: pinned tabs come first, the tabs of a group are next to each
 * other, a group's tabs are pinned when it is and only then, every group has a tab, the tab in
 * front is never hidden in a collapsed group, and a comparison compares two other tabs that
 * show files.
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
 * Returns what a tab compares, if it is a comparison.
 *
 * @param tab - The tab.
 * @returns The comparison, or undefined if the tab shows a file.
 */
export function comparisonOf(tab: Tab | undefined): Comparison | undefined {
  return tab?.location.kind === "compare" ? tab.location : undefined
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
 * Returns the tabs whose files a tab compares.
 *
 * @param tab - The tab.
 * @returns Their ids, none if the tab shows a file.
 */
export function sidesOf(tab: Tab): Set<string> {
  const comparison = comparisonOf(tab)
  return new Set(comparison ? [comparison.leftId, comparison.rightId] : [])
}
