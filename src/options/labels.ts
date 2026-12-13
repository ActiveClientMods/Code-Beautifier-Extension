/**
 * What the choices on the settings page are called, and the texts about what is stored.
 *
 * @packageDocumentation
 */
import { m } from "../paraglide/messages";
import type { LogThreshold } from "../log/levels";
import type { Accent, ManyTabs, OpenDepth, OpenFilesIn, Theme } from "../settings/settings";
import type { Language } from "../shared/i18n";

/** Returns what each theme is called. */
export const THEME_LABELS: Readonly<Record<Theme, () => string>> = {
  system: m.themeSystem,
  light: m.themeLight,
  dark: m.themeDark,
};

/** Returns what each accent colour is called. */
export const ACCENT_LABELS: Readonly<Record<Accent, () => string>> = {
  violet: m.accentViolet,
  blue: m.accentBlue,
  teal: m.accentTeal,
  green: m.accentGreen,
  pink: m.accentPink,
};

/** Returns what each place where files open is called. */
export const OPEN_FILES_IN_LABELS: Readonly<Record<OpenFilesIn, () => string>> = {
  "own-tab": m.openFilesInOwnTab,
  workspace: m.openFilesInWorkspace,
};

/** Returns what each way of fitting many tabs is called. */
export const MANY_TABS_LABELS: Readonly<Record<ManyTabs, () => string>> = {
  shrink: m.manyTabsShrink,
  scroll: m.manyTabsScroll,
  wrap: m.manyTabsWrap,
};

/** Returns what each log level is called. */
export const LOG_LEVEL_LABELS: Readonly<Record<LogThreshold, () => string>> = {
  off: m.logLevelOff,
  error: m.logLevelError,
  warning: m.logLevelWarning,
  info: m.logLevelInfo,
  debug: m.logLevelDebug,
  trace: m.logLevelTrace,
};

/** The action names and labels of the indentations. */
export const INDENTS: Readonly<Record<string, { readonly key: string; readonly label: () => string }>> = {
  "  ": { key: "2-spaces", label: m.indentTwoSpaces },
  "    ": { key: "4-spaces", label: m.indentFourSpaces },
  "\t": { key: "tab", label: m.indentTab },
};

/**
 * Returns what a choice of how far files unfold is called.
 *
 * @param depth - The choice.
 * @returns Its label, such as `Auto` or `2`.
 */
export function openDepthLabel(depth: OpenDepth): string {
  if (depth === "auto") return m.depthAuto();
  return depth === "all" ? m.depthAll() : String(depth);
}

/**
 * Returns what a language is called in the list of languages: its own name, or Browser.
 *
 * @param language - The language.
 * @returns For example `Deutsch`.
 */
export function languageLabel(language: Language): string {
  if (language === "auto") return m.languageBrowser();
  const name = new Intl.DisplayNames([language], { type: "language" }).of(language) ?? language;
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}

/**
 * Says how many searches are stored.
 *
 * @param searches - The number of searches.
 * @param files - The number of files they belong to.
 * @returns For example "34 searches in 6 files are stored", or that none are.
 */
export function searchHistoryText(searches: number, files: number): string {
  if (searches === 0) return m.noSearchesStored();
  return m.searchesStored({ searches, files });
}

/**
 * Says how many copies of files are stored, and their size.
 *
 * @param files - The number of copies.
 * @param bytes - Their size in bytes.
 * @returns For example "3 files are stored, 1.2 MB in all", or that none are.
 */
export function copiesText(files: number, bytes: number): string {
  if (files === 0) return m.noCopiesStored();
  const size =
    bytes < 1_000_000
      ? m.sizeKilobytes({ size: Math.max(1, Math.round(bytes / 1000)) })
      : m.sizeMegabytes({ size: bytes / 1_000_000 });
  return m.copiesStored({ count: files, size });
}

/**
 * Says how many entries the log holds.
 *
 * @param count - The number of entries.
 * @returns For example "120 entries are stored", or that the log is empty.
 */
export function logText(count: number): string {
  return count === 0 ? m.noLogStored() : m.logStored({ count });
}
