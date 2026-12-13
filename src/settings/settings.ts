import type { LogThreshold } from "../log/levels";
import type { Language } from "../shared/i18n";

/**
 * How far files can be unfolded when they open: as many levels as fit in a budget, a level, or
 * all. In the order the settings page shows them.
 */
export const OPEN_DEPTH_CHOICES = ["auto", 1, 2, 3, "all"] as const;

/** How far a file is unfolded when it opens. */
export type OpenDepth = (typeof OPEN_DEPTH_CHOICES)[number];

/** The themes, in the order the settings page shows them. */
export const THEME_CHOICES = ["system", "light", "dark"] as const;

/** Whether the page is light, dark, or follows the system. */
export type Theme = (typeof THEME_CHOICES)[number];

/** The accent colours, in the order the settings page shows them. */
export const ACCENT_CHOICES = ["violet", "blue", "teal", "green", "pink"] as const;

/** The colour that marks what is selected, focused, switched on or in front. */
export type Accent = (typeof ACCENT_CHOICES)[number];

/** Where local files open, in the order the settings page shows them. */
export const OPEN_FILES_IN_CHOICES = ["own-tab", "workspace"] as const;

/** Where a local file opens: in its own browser tab, or in the workspace's tabs. */
export type OpenFilesIn = (typeof OPEN_FILES_IN_CHOICES)[number];

/** What the tabs of the workspace do when they don't fit in one row, in the order the settings page shows them. */
export const MANY_TABS_CHOICES = ["shrink", "scroll", "wrap"] as const;

/**
 * What the tabs do when they don't fit in one row: shrink before the row scrolls, keep their
 * width and scroll the row, or wrap into more rows.
 */
export type ManyTabs = (typeof MANY_TABS_CHOICES)[number];

/** Numbers that tune how files are laid out and how the view behaves. */
export interface Settings {
  /** The language of the text of the page, or `auto` for the browser's. */
  readonly language: Language;
  /** Whether the page is light, dark, or follows the system. */
  readonly theme: Theme;
  /** The colour that marks what is selected, focused, switched on or in front. */
  readonly accent: Accent;
  /** Whether long lines wrap when a file opens. The Wrap button switches it for the open file. */
  readonly wrapLines: boolean;
  /** Indentation per level used by the Copy buttons. */
  readonly copyIndent: string;
  /** Text up to this many characters stays on one line with its tags. */
  readonly inlineTextMaxLength: number;
  /** Opening tags longer than this many characters put each attribute on a line of its own. */
  readonly openingTagMaxLength: number;
  /** How far a file is unfolded when it opens. */
  readonly openDepth: OpenDepth;
  /** With `openDepth` at `auto`, whole levels are unfolded as long as about this many lines or fewer are shown. */
  readonly initialLineBudget: number;
  /** At most this many search hits are highlighted at the same time. */
  readonly maxSearchHighlights: number;
  /** How long a Copy button shows that it copied, in milliseconds. */
  readonly copyFeedbackMs: number;
  /** Values and texts longer than this many characters are shortened until they are clicked. */
  readonly longValueLength: number;
  /** How many characters of a shortened value are shown. */
  readonly longValuePreview: number;
  /**
   * Whether shortened values show only their badge when a file opens, and Source view folds
   * lines just as long. The button in the toolbar switches it for the open file.
   */
  readonly hideLongValues: boolean;
  /**
   * Where a local file opens: in its own browser tab, with a button that moves it to the
   * workspace, or in the workspace straight away. Files in private windows always open in their own tab.
   */
  readonly openFilesIn: OpenFilesIn;
  /**
   * Whether the workspace keeps a copy of the text of each file open in a tab, in the browser,
   * so it can show the file and say so when the file moved, changed or is gone.
   */
  readonly keepFileCopies: boolean;
  /** What the tabs of the workspace do when they don't fit in one row. */
  readonly manyTabs: ManyTabs;
  /** At most this many opening tags of the elements around the top of the window stay pinned under the toolbar. 0 pins none. */
  readonly stickyHeaderLines: number;
  /** Whether searches run with Enter are stored and offered again. */
  readonly rememberSearches: boolean;
  /** How many searches are kept for each file. */
  readonly searchesPerFile: number;
  /**
   * How much the extension logs: nothing, or what happens of a severity and every more severe
   * one. The log stays on this device, see `log/logging.ts`.
   */
  readonly logLevel: LogThreshold;
  /**
   * Whether the log writes the whole addresses and paths of files. Off, it writes only the
   * file's name, so a log that is shared doesn't show the folders, which may name the user.
   */
  readonly logFullAddresses: boolean;
}

/**
 * The settings the extension runs with. The settings page changes some of them (see
 * `stored-settings.ts`). Change the others here and rebuild.
 */
export const DEFAULT_SETTINGS = {
  language: "auto",
  theme: "system",
  accent: "violet",
  wrapLines: true,
  copyIndent: "  ",
  inlineTextMaxLength: 80,
  openingTagMaxLength: 100,
  openDepth: "auto",
  initialLineBudget: 3000,
  maxSearchHighlights: 5000,
  copyFeedbackMs: 1200,
  longValueLength: 2000,
  longValuePreview: 300,
  hideLongValues: false,
  openFilesIn: "own-tab",
  keepFileCopies: false,
  manyTabs: "shrink",
  stickyHeaderLines: 5,
  rememberSearches: true,
  searchesPerFile: 20,
  logLevel: "warning",
  logFullAddresses: false,
} as const satisfies Settings;
