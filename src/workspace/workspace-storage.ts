import { EMPTY_WORKSPACE, type Tab, type TabLocation, type Workspace } from "./state"

/** The key the workspace is stored under. */
const STORAGE_KEY = "workspace"

/** The most tabs that are kept, so a broken store cannot grow without end. */
export const MAX_STORED_TABS = 500

/**
 * Reads a stored location, keeping only those that can be read again.
 *
 * @param stored - What was stored.
 * @returns The location, or null if it is not valid or lasts only while the page is open.
 */
function readLocation(stored: unknown): TabLocation | null {
  if (stored === null || typeof stored !== "object") return null
  const { kind, url, key } = stored as Record<string, unknown>
  if (kind === "url" && typeof url === "string" && url.startsWith("file:")) return { kind, url }
  if (kind === "handle" && typeof key === "string" && key !== "") return { kind, key }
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
  const { id, name, label, location, pinned } = stored as Record<string, unknown>
  const where = readLocation(location)
  if (typeof id !== "string" || id === "" || typeof name !== "string" || name === "" || !where) return null
  const tab: Tab = { id, name, location: where, pinned: pinned === true }
  return typeof label === "string" && label.trim() !== "" ? { ...tab, label: label.trim() } : tab
}

/**
 * Reads the stored workspace, keeping only valid tabs.
 *
 * @remarks
 * Tabs with an id seen before are dropped, pinned tabs are moved in front of the others, and
 * a tab in front that is gone is replaced by the first tab.
 *
 * @param stored - What was stored, which may be missing or come from an older version.
 * @returns The workspace.
 */
export function readWorkspace(stored: unknown): Workspace {
  if (stored === null || typeof stored !== "object") return EMPTY_WORKSPACE
  const { tabs, activeId } = stored as Record<string, unknown>
  if (!Array.isArray(tabs)) return EMPTY_WORKSPACE
  const seen = new Set<string>()
  const valid: Tab[] = []
  for (const each of tabs.slice(0, MAX_STORED_TABS)) {
    const tab = readTab(each)
    if (!tab || seen.has(tab.id)) continue
    seen.add(tab.id)
    valid.push(tab)
  }
  const ordered = [...valid.filter((tab) => tab.pinned), ...valid.filter((tab) => !tab.pinned)]
  const active = typeof activeId === "string" && seen.has(activeId) ? activeId : (ordered[0]?.id ?? null)
  return { tabs: ordered, activeId: active }
}

/**
 * Returns what is stored of a workspace: the tabs whose files can be read again.
 *
 * @param workspace - The workspace.
 * @returns The workspace to store.
 */
export function storedWorkspace(workspace: Workspace): Workspace {
  const tabs = workspace.tabs.filter((tab) => tab.location.kind !== "session")
  const activeId = tabs.some((tab) => tab.id === workspace.activeId) ? workspace.activeId : (tabs[0]?.id ?? null)
  return { tabs, activeId }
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
