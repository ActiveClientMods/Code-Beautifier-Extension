import {
  activateTab,
  EMPTY_WORKSPACE,
  GROUP_COLORS,
  isHidden,
  repairWorkspace,
  type Tab,
  type TabGroup,
  type TabLocation,
  type Workspace,
} from "../state/state"

/** The key the workspace is stored under. */
const STORAGE_KEY = "workspace"

/** The most tabs that are kept, so a broken store cannot grow without end. */
export const MAX_STORED_TABS = 500

/**
 * Reads a stored location, keeping only those that can be read again. A comparison with an
 * unknown layout or text gets the default one.
 *
 * @param stored - What was stored.
 * @returns The location, or null if it is not valid or lasts only while the page is open.
 */
function readLocation(stored: unknown): TabLocation | null {
  if (stored === null || typeof stored !== "object") return null
  const { kind, url, key, leftId, rightId, layout, text } = stored as Record<string, unknown>
  if (kind === "url" && typeof url === "string" && url.startsWith("file:")) return { kind, url }
  if (kind === "handle" && typeof key === "string" && key !== "") return { kind, key }
  if (kind === "compare" && typeof leftId === "string" && typeof rightId === "string") {
    return {
      kind,
      leftId,
      rightId,
      layout: layout === "inline" ? "inline" : "split",
      text: text === "source" ? "source" : "formatted",
    }
  }
  return null
}

/**
 * Reads a stored tab.
 *
 * @param stored - What was stored.
 * @returns The tab, or null if it is not valid.
 */
function readTab(stored: unknown): Tab | null {
  if (stored === null || typeof stored !== "object") return null
  const { id, name, label, location, pinned, groupId } = stored as Record<string, unknown>
  const where = readLocation(location)
  if (typeof id !== "string" || id === "" || typeof name !== "string" || name === "" || !where) return null
  const tab: Tab = {
    id,
    name,
    location: where,
    pinned: pinned === true,
    ...(typeof label === "string" && label.trim() !== "" ? { label: label.trim() } : {}),
    ...(typeof groupId === "string" && groupId !== "" ? { groupId } : {}),
  }
  return tab
}

/**
 * Reads a stored group. An unknown colour becomes the first one.
 *
 * @param stored - What was stored.
 * @returns The group, or null if it is not valid.
 */
function readGroup(stored: unknown): TabGroup | null {
  if (stored === null || typeof stored !== "object") return null
  const { id, name, color, pinned, collapsed } = stored as Record<string, unknown>
  if (typeof id !== "string" || id === "" || typeof name !== "string") return null
  return {
    id,
    name: name.trim(),
    color: GROUP_COLORS.find((each) => each === color) ?? GROUP_COLORS[0],
    pinned: pinned === true,
    collapsed: collapsed === true,
  }
}

/**
 * Reads the valid items of a stored list, at most {@link MAX_STORED_TABS} of them, each id only once.
 *
 * @param stored - What was stored.
 * @param read - Reads one item, or gives null for an item that is not valid.
 * @returns The valid items, in order.
 */
function readList<T extends { readonly id: string }>(stored: unknown, read: (item: unknown) => T | null): T[] {
  if (!Array.isArray(stored)) return []
  const seen = new Set<string>()
  return stored.slice(0, MAX_STORED_TABS).flatMap((each: unknown) => {
    const item = read(each)
    if (!item || seen.has(item.id)) return []
    seen.add(item.id)
    return [item]
  })
}

/**
 * Brings the first tab that is not hidden in a collapsed group to the front, if no tab is in front.
 *
 * @param workspace - The workspace.
 * @returns The workspace with a tab in front, unless it has no tabs.
 */
function withTabInFront(workspace: Workspace): Workspace {
  if (workspace.activeId !== null) return workspace
  const first = workspace.tabs.find((tab) => !isHidden(workspace, tab)) ?? workspace.tabs[0]
  return first ? activateTab(workspace, first.id) : workspace
}

/**
 * Reads the stored workspace, keeping only valid tabs and groups.
 *
 * @remarks
 * Tabs and groups with an id seen before are dropped, and the rest is made to keep the rules
 * of a workspace (see `repairWorkspace`): pinned tabs come first, a group's tabs are next to
 * each other, and so on. A tab in front that is gone is replaced by the first tab that is not
 * hidden in a collapsed group.
 *
 * @param stored - What was stored, which may be missing or come from an older version.
 * @returns The workspace.
 */
export function readWorkspace(stored: unknown): Workspace {
  if (stored === null || typeof stored !== "object") return EMPTY_WORKSPACE
  const { tabs, groups, activeId } = stored as Record<string, unknown>
  const valid = readList(tabs, readTab)
  if (valid.length === 0) return EMPTY_WORKSPACE
  const active = typeof activeId === "string" && valid.some((tab) => tab.id === activeId) ? activeId : null
  return withTabInFront(repairWorkspace({ tabs: valid, groups: readList(groups, readGroup), activeId: active }))
}

/**
 * Returns what is stored of a workspace: the tabs whose files can be read again, the
 * comparisons of those files, and their groups.
 *
 * @param workspace - The workspace.
 * @returns The workspace to store.
 */
export function storedWorkspace(workspace: Workspace): Workspace {
  const tabs = workspace.tabs.filter((tab) => tab.location.kind !== "session")
  const activeId = tabs.some((tab) => tab.id === workspace.activeId) ? workspace.activeId : null
  return withTabInFront(repairWorkspace({ ...workspace, tabs, activeId }))
}

/**
 * Reads the stored workspace.
 *
 * @returns The workspace, or an empty one if storage cannot be read.
 */
export async function loadWorkspace(): Promise<Workspace> {
  try {
    const items = await chrome.storage.local.get(STORAGE_KEY)
    return readWorkspace(items[STORAGE_KEY])
  } catch {
    return EMPTY_WORKSPACE
  }
}

/** The last save, which the next one waits for. */
let lastSave: Promise<void> = Promise.resolve()

/**
 * Stores a workspace, after the saves before it.
 *
 * @remarks
 * Saves run one after the other, so tabs closed in quick succession are stored in the order
 * they closed, and the last state always wins.
 *
 * @param workspace - The workspace.
 * @returns A promise that settles once it is stored.
 */
export function saveWorkspace(workspace: Workspace): Promise<void> {
  const save = async (): Promise<void> => {
    await chrome.storage.local.set({ [STORAGE_KEY]: storedWorkspace(workspace) })
  }
  lastSave = lastSave.then(save, save)
  return lastSave
}
