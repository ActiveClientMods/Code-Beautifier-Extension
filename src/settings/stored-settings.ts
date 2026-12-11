import { LANGUAGE_CHOICES } from "../shared/i18n"
import {
  DEFAULT_SETTINGS,
  MANY_TABS_CHOICES,
  OPEN_DEPTH_CHOICES,
  OPEN_FILES_IN_CHOICES,
  type Settings,
  THEME_CHOICES,
} from "./settings"

/** The settings the settings page changes. */
export type UserSettings = Pick<
  Settings,
  | "language"
  | "theme"
  | "wrapLines"
  | "stickyHeaderLines"
  | "copyIndent"
  | "longValueLength"
  | "hideLongValues"
  | "openFilesIn"
  | "keepFileCopies"
  | "manyTabs"
  | "openDepth"
  | "rememberSearches"
  | "searchesPerFile"
>

/** How many opening tags can stay pinned under the toolbar. */
export const STICKY_LINE_CHOICES: readonly number[] = [0, 3, 5, 8]
/** The indentations Copy can use. */
export const INDENT_CHOICES: readonly string[] = ["  ", "    ", "\t"]
/** The lengths a value can have before it is shortened. */
export const LONG_VALUE_RANGE = { min: 200, max: 1_000_000 } as const
/** How many searches can be kept for each file. */
export const SEARCHES_PER_FILE_RANGE = { min: 5, max: 100 } as const

/** The key the settings are stored under. */
const STORAGE_KEY = "settings"

/**
 * Tells whether a stored value is a whole number within a range.
 *
 * @param value - The value.
 * @param range - The smallest and the largest number allowed.
 * @returns True if it is.
 */
function isWholeNumberIn(value: unknown, range: { readonly min: number; readonly max: number }): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= range.min && value <= range.max
}

/**
 * Reads the settings the settings page stored, keeping only valid values.
 *
 * @param stored - What was stored, which may be missing or come from an older version.
 * @returns The valid settings. The others are left out, so their defaults apply.
 */
export function readUserSettings(stored: unknown): Partial<UserSettings> {
  if (stored === null || typeof stored !== "object") return {}
  const {
    language,
    theme,
    wrapLines,
    stickyHeaderLines,
    copyIndent,
    longValueLength,
    hideLongValues,
    openFilesIn,
    keepFileCopies,
    manyTabs,
    openDepth,
    rememberSearches,
    searchesPerFile,
  } = stored as Record<string, unknown>
  const settings: { -readonly [K in keyof UserSettings]?: UserSettings[K] } = {}
  const languageChoice = LANGUAGE_CHOICES.find((choice) => choice === language)
  if (languageChoice !== undefined) settings.language = languageChoice
  const themeChoice = THEME_CHOICES.find((choice) => choice === theme)
  if (themeChoice !== undefined) settings.theme = themeChoice
  if (typeof wrapLines === "boolean") settings.wrapLines = wrapLines
  if (typeof stickyHeaderLines === "number" && STICKY_LINE_CHOICES.includes(stickyHeaderLines)) {
    settings.stickyHeaderLines = stickyHeaderLines
  }
  if (typeof copyIndent === "string" && INDENT_CHOICES.includes(copyIndent)) settings.copyIndent = copyIndent
  if (isWholeNumberIn(longValueLength, LONG_VALUE_RANGE)) settings.longValueLength = longValueLength
  if (typeof hideLongValues === "boolean") settings.hideLongValues = hideLongValues
  const openIn = OPEN_FILES_IN_CHOICES.find((choice) => choice === openFilesIn)
  if (openIn !== undefined) settings.openFilesIn = openIn
  if (typeof keepFileCopies === "boolean") settings.keepFileCopies = keepFileCopies
  const tabs = MANY_TABS_CHOICES.find((choice) => choice === manyTabs)
  if (tabs !== undefined) settings.manyTabs = tabs
  const depth = OPEN_DEPTH_CHOICES.find((choice) => choice === openDepth)
  if (depth !== undefined) settings.openDepth = depth
  if (typeof rememberSearches === "boolean") settings.rememberSearches = rememberSearches
  if (isWholeNumberIn(searchesPerFile, SEARCHES_PER_FILE_RANGE)) settings.searchesPerFile = searchesPerFile
  return settings
}

/**
 * Returns the settings to run with: the defaults, with what the settings page stored.
 *
 * @returns The settings. The defaults if storage cannot be read.
 */
export async function loadSettings(): Promise<Settings> {
  try {
    const items = await chrome.storage.local.get(STORAGE_KEY)
    return { ...DEFAULT_SETTINGS, ...readUserSettings(items[STORAGE_KEY]) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/**
 * Calls a listener with the settings to run with whenever the settings page changes them.
 *
 * @param listener - Called with the new settings.
 */
export function watchSettings(listener: (settings: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    const change = changes[STORAGE_KEY]
    if (areaName === "local" && change) listener({ ...DEFAULT_SETTINGS, ...readUserSettings(change.newValue) })
  })
}

/** The last save, which the next one waits for. */
let lastSave: Promise<void> = Promise.resolve()

/**
 * Stores settings, keeping the stored ones that are not given.
 *
 * @remarks
 * Each save reads the stored settings, merges the changes and writes them back. Saves run one
 * after the other, so quick changes, such as several clicks in a row, never read the settings
 * before an earlier change is written and so never undo it.
 *
 * @param changes - The settings to change.
 * @returns A promise that settles once the changes are stored.
 */
export function saveUserSettings(changes: Partial<UserSettings>): Promise<void> {
  const save = async (): Promise<void> => {
    const items = await chrome.storage.local.get(STORAGE_KEY)
    await chrome.storage.local.set({ [STORAGE_KEY]: { ...readUserSettings(items[STORAGE_KEY]), ...changes } })
  }
  lastSave = lastSave.then(save, save)
  return lastSave
}

/** Removes the stored settings, so the defaults apply again. */
export async function clearUserSettings(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY)
}
