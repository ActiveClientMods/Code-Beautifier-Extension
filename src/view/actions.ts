/**
 * The names of the buttons, fields and menu commands of every page, as their `data-action`
 * attribute carries them.
 *
 * @remarks
 * The tests find the controls by these names, and the log records them for each click. Write a
 * name as `ACTION.copyText`, never as the text `"copy-text"`, so a misspelt name does not compile.
 * Names built from a value, such as `theme-dark` or `level-2`, come from the functions below.
 *
 * @packageDocumentation
 */
import type { SearchOptions } from "../formats/core/query";

/** The fixed names, by what they do. */
export const ACTION = {
  // The toolbar of a file
  copy: "copy",
  copyFileConverted: "copy-file-converted",
  viewFormatted: "view-formatted",
  viewSource: "view-source",
  collapseAll: "collapse-all",
  expandAll: "expand-all",
  wrap: "wrap",
  hideLongValues: "hide-long-values",
  openInTabs: "open-in-tabs",
  alwaysFormat: "always-format",
  // The status bar and the error banner
  copyText: "copy-text",
  copyConverted: "copy-converted",
  copyElement: "copy-element",
  copyPath: "copy-path",
  jumpToError: "jump-to-error",
  goToSum: "go-to-sum",
  // The search box, its hint and its history
  searchPrevious: "search-previous",
  searchNext: "search-next",
  useWildcard: "use-wildcard",
  clearFileHistory: "clear-file-history",
  removeSearch: "remove-search",
  // Attachments in a file
  openAttachment: "open-attachment",
  saveAttachment: "save-attachment",
  // A comparison
  previousChange: "previous-change",
  nextChange: "next-change",
  swapSides: "swap-sides",
  compareSideBySide: "compare-side-by-side",
  compareInline: "compare-inline",
  compareFormatted: "compare-formatted",
  compareSource: "compare-source",
  showUnchanged: "show-unchanged",
  // The tab strip and the menus of tabs and groups
  openFiles: "open-files",
  tabMenu: "tab-menu",
  pinTab: "pin-tab",
  unpinTab: "unpin-tab",
  renameTab: "rename-tab",
  reloadTab: "reload-tab",
  closeTab: "close-tab",
  closeOtherTabs: "close-other-tabs",
  closeTabsToTheRight: "close-tabs-to-the-right",
  compareWith: "compare-with",
  compareWithTab: "compare-with-tab",
  openInOwnTab: "open-in-own-tab",
  addToNewGroup: "add-to-new-group",
  addToGroup: "add-to-group",
  removeFromGroup: "remove-from-group",
  groupMenu: "group-menu",
  renameGroup: "rename-group",
  expandGroup: "expand-group",
  collapseGroup: "collapse-group",
  pinGroup: "pin-group",
  unpinGroup: "unpin-group",
  ungroup: "ungroup",
  closeGroup: "close-group",
  // What a tab shows in place of its file
  tryAgain: "try-again",
  allowReading: "allow-reading",
  chooseFile: "choose-file",
  showTab: "show-tab",
  showFileNow: "show-file-now",
  openFileNowInNewTab: "open-file-now-in-new-tab",
  keepStoredCopy: "keep-stored-copy",
  // A file's page when the file moved to the page of tabs
  goToWorkspace: "go-to-workspace",
  // The settings page
  siteToAllow: "site-to-allow",
  allowSite: "allow-site",
  removeSite: "remove-site",
  longValueLength: "long-value-length",
  searchesPerFile: "searches-per-file",
  language: "language",
  resetSettings: "reset-settings",
  clearSearchHistory: "clear-search-history",
  clearFileCopies: "clear-file-copies",
  downloadLog: "download-log",
  clearLog: "clear-log",
} as const satisfies Record<string, string>;

/** The rows of choices on the settings page. Each button of a row is named by the row and its choice's key. */
export const CHOICE_ROW = {
  theme: "theme",
  accent: "accent",
  wrapLines: "wrap-lines",
  pinnedTags: "pinned-tags",
  openFilesIn: "open-files-in",
  openDepth: "open-depth",
  formatResponses: "format-responses",
  hideLongValues: "hide-long-values",
  manyTabs: "many-tabs",
  keepFileCopies: "keep-file-copies",
  indent: "indent",
  rememberSearches: "remember-searches",
  logLevel: "log-level",
  logFullAddresses: "log-full-addresses",
} as const satisfies Record<string, string>;

/** A row of choices on the settings page. */
export type ChoiceRow = (typeof CHOICE_ROW)[keyof typeof CHOICE_ROW];

/** The name of a button, field or menu command. */
export type Action =
  | (typeof ACTION)[keyof typeof ACTION]
  | `${ChoiceRow}-${string}`
  | `level-${number}`
  | `search-${keyof SearchOptions}`
  | `group-color-${string}`;

/**
 * Returns the name of a choice's button on the settings page.
 *
 * @param row - The row of choices.
 * @param key - The choice's key, the same in every language, such as `dark` or `off`.
 * @returns The name, such as `theme-dark`.
 */
export function choiceAction(row: ChoiceRow, key: string): Action {
  return `${row}-${key}`;
}

/**
 * Returns the name of the button that folds a file down to a level.
 *
 * @param level - The level, from 1.
 * @returns The name, such as `level-2`.
 */
export function levelAction(level: number): Action {
  return `level-${level}`;
}

/**
 * Returns the name of a switch of the search box.
 *
 * @param option - The search option it switches.
 * @returns The name, such as `search-regex`.
 */
export function searchOptionAction(option: keyof SearchOptions): Action {
  return `search-${option}`;
}

/**
 * Returns the name of the menu command that gives a group a colour.
 *
 * @param color - The colour, such as `blue`.
 * @returns The name, such as `group-color-blue`.
 */
export function groupColorAction(color: string): Action {
  return `group-color-${color}`;
}

/**
 * Returns a CSS selector for the elements with a name.
 *
 * @param action - The name.
 * @returns The selector, such as `[data-action="copy"]`.
 */
export function actionSelector(action: Action): string {
  return `[data-action="${action}"]`;
}
