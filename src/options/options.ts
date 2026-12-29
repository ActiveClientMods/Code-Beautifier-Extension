/**
 * Code Language Beautifier settings page.
 *
 * @remarks
 * Opened from the extension's Details page or its menu. It changes a few settings, stored with
 * `chrome.storage.local` so they stay on this device. Files that open or reload afterwards use
 * them. It also sets how much the extension logs, and downloads and clears the log. It is built
 * from the same tokens, buttons and switches as the viewer.
 *
 * @packageDocumentation
 */
import { m } from "../paraglide/messages";
import {
  ACCENT_CHOICES,
  DEFAULT_SETTINGS,
  MANY_TABS_CHOICES,
  OPEN_DEPTH_CHOICES,
  OPEN_FILES_IN_CHOICES,
  type Settings,
  THEME_CHOICES,
} from "../settings/settings";
import {
  clearUserSettings,
  INDENT_CHOICES,
  LONG_VALUE_RANGE,
  loadSettings,
  saveUserSettings,
  SEARCHES_PER_FILE_RANGE,
  STICKY_LINE_CHOICES,
  type UserSettings,
} from "../settings/stored-settings";
import { LANGUAGE_CHOICES, type Language, useLanguage } from "../shared/i18n";
import { CLASS } from "../view/classes";
import { createButton, createElement } from "../view/dom";
import { createStampValue } from "../view/components/stamp";
import { clearHistories, countSearches, loadHistories } from "../view/search/search-history";
import { applyAccent, applyTheme } from "../view/theme";
import { clearCopies, copyUsage } from "../workspace/storage/file-copies";
import {
  createAccentSwatch,
  createChoiceRow,
  createGroup,
  createHeader,
  createNumberInput,
  createRow,
  ON_OFF,
} from "./controls";
import {
  ACCENT_LABELS,
  copiesText,
  INDENTS,
  languageLabel,
  LOG_LEVEL_LABELS,
  logText,
  MANY_TABS_LABELS,
  OPEN_FILES_IN_LABELS,
  openDepthLabel,
  searchHistoryText,
  THEME_LABELS,
} from "./labels";
import { ACTION, actionSelector, CHOICE_ROW } from "../view/actions";
import { SCRIPT } from "../log/entry";
import { LOG_LEVEL_CHOICES } from "../log/levels";
import { clearLog, countLog, downloadLog } from "../log/log-file";
import { getLog, startLogging } from "../log/logging";
import { ALLOW_PARAMETER } from "../shared/response-messages";
import { WebsitesGroup } from "./websites";

/** The logger of the settings page. */
const log = getLog("options");

/** How long the header says that a change was saved, after the last one, in milliseconds. */
const NOTE_MS = DEFAULT_SETTINGS.copyFeedbackMs * 2;

/**
 * The settings page: a header that stays at the top, groups of settings with one row each, and a
 * footer with a note and the reset button.
 */
class OptionsPage {
  readonly element = createElement("main", CLASS.options);
  /** Says what was just done, such as Saved, and is read out by screen readers. */
  readonly #note = createElement("span", CLASS.savedNote);
  /** The last cell of the header's stamp, which holds the note. */
  readonly #saveState = createStampValue(CLASS.saveState);
  /** The group of settings for websites, made anew with the page. */
  #websites: WebsitesGroup | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** The settings in use, with the changes made on the page. */
  #settings: Settings = DEFAULT_SETTINGS;

  /** Creates the page. It stays empty until {@link OptionsPage.show} is called. */
  constructor() {
    this.#note.setAttribute("role", "status");
  }

  /**
   * Shows the page for the settings, in the language they choose.
   *
   * @param settings - The settings in use.
   */
  show(settings: Settings): void {
    this.#settings = settings;
    useLanguage(settings.language);
    document.title = m.settingsPageTitle();
    applyTheme(document.documentElement, settings.theme);
    applyAccent(document.documentElement, settings.accent);
    // The note stays through the new page, so a change of language still says it was saved
    this.#saveState.replaceChildren(createElement("span", CLASS.saveIdle, m.savedAutomatically()), this.#note);
    this.element.replaceChildren(createHeader(this.#saveState), this.#createList(settings), this.#createFooter());
  }

  /**
   * Creates the note about where settings are kept and the reset button.
   *
   * @returns The footer.
   */
  #createFooter(): HTMLElement {
    const reset = createButton({
      label: m.resetDefaults(),
      action: ACTION.resetSettings,
      icon: "reset",
      variant: "outline",
      onClick: () => {
        log.info("Resetting the settings to their defaults");
        // Stored copies are off by default, so none may stay
        void Promise.all([clearUserSettings(), clearCopies()]).then(() => {
          this.show(DEFAULT_SETTINGS);
          this.#confirm(m.defaultsRestored());
        });
      },
    });
    const footer = createElement("footer", CLASS.optionsFooter);
    footer.append(createElement("p", undefined, m.privacyNote()), reset);
    return footer;
  }

  /**
   * Creates the groups of settings.
   *
   * @param settings - The settings in use.
   * @returns The groups, in one element.
   */
  #createList(settings: Settings): HTMLElement {
    const list = createElement("div");
    list.append(
      this.#createAppearance(settings),
      this.#createOpening(settings),
      this.#createWebsites(),
      this.#createTabs(settings),
      this.#createCopying(settings),
      this.#createSearching(settings),
      this.#createLogging(settings),
    );
    return list;
  }

  /**
   * Creates the group of settings for how the page and files look.
   *
   * @param settings - The settings in use.
   * @returns The group.
   */
  #createAppearance(settings: Settings): HTMLElement {
    return createGroup(m.groupAppearance(), [
      createRow(m.language(), m.languageDescription(), this.#createLanguageList(settings.language)),
      createChoiceRow(m.theme(), m.themeDescription(), {
        action: CHOICE_ROW.theme,
        choices: THEME_CHOICES,
        labelOf: (theme) => THEME_LABELS[theme](),
        current: settings.theme,
        onChoose: (theme) => {
          applyTheme(document.documentElement, theme);
          this.#save({ theme });
        },
      }),
      createChoiceRow(m.accent(), m.accentDescription(), {
        action: CHOICE_ROW.accent,
        choices: ACCENT_CHOICES,
        labelOf: (accent) => ACCENT_LABELS[accent](),
        markOf: createAccentSwatch,
        current: settings.accent,
        onChoose: (accent) => {
          applyAccent(document.documentElement, accent);
          this.#save({ accent });
        },
      }),
      createChoiceRow(m.wrapLines(), m.wrapDescription(), {
        ...ON_OFF,
        action: CHOICE_ROW.wrapLines,
        current: settings.wrapLines,
        onChoose: (wrapLines) => {
          this.#save({ wrapLines });
        },
      }),
      createChoiceRow(m.pinnedTags(), m.pinnedTagsDescription(), {
        action: CHOICE_ROW.pinnedTags,
        choices: STICKY_LINE_CHOICES,
        keyOf: (lines) => (lines === 0 ? "off" : String(lines)),
        labelOf: (lines) => (lines === 0 ? m.off() : String(lines)),
        current: settings.stickyHeaderLines,
        onChoose: (stickyHeaderLines) => {
          this.#save({ stickyHeaderLines });
        },
      }),
    ]);
  }

  /**
   * Creates the group of settings for how files open.
   *
   * @param settings - The settings in use.
   * @returns The group.
   */
  #createOpening(settings: Settings): HTMLElement {
    return createGroup(m.groupOpening(), [
      createChoiceRow(m.openFilesIn(), m.openFilesInDescription(), {
        action: CHOICE_ROW.openFilesIn,
        choices: OPEN_FILES_IN_CHOICES,
        labelOf: (place) => OPEN_FILES_IN_LABELS[place](),
        current: settings.openFilesIn,
        onChoose: (openFilesIn) => {
          this.#save({ openFilesIn });
        },
      }),
      createChoiceRow(m.unfoldOnOpen(), m.unfoldOnOpenDescription(), {
        action: CHOICE_ROW.openDepth,
        choices: OPEN_DEPTH_CHOICES,
        labelOf: openDepthLabel,
        current: settings.openDepth,
        onChoose: (openDepth) => {
          this.#save({ openDepth });
        },
      }),
      createRow(
        m.shortenValues(),
        m.shortenValuesDescription(),
        createNumberInput({
          value: settings.longValueLength,
          range: LONG_VALUE_RANGE,
          step: 100,
          action: ACTION.longValueLength,
          label: m.shortenValuesLabel(),
          unit: m.unitCharacters(),
          onChange: (longValueLength) => {
            this.#save({ longValueLength });
          },
        }),
      ),
      createChoiceRow(m.hideLongValues(), m.hideLongValuesDescription(), {
        ...ON_OFF,
        action: CHOICE_ROW.hideLongValues,
        current: settings.hideLongValues,
        onChoose: (hideLongValues) => {
          this.#save({ hideLongValues });
        },
      }),
    ]);
  }

  /**
   * Creates the group of settings for websites, which fills in once the browser said which are allowed.
   *
   * @returns The group.
   */
  #createWebsites(): HTMLElement {
    this.#websites = new WebsitesGroup((text) => {
      this.#confirm(text);
    });
    void this.#websites.refresh();
    return this.#websites.element;
  }

  /** Shows which websites are allowed again, as the browser's own settings can change them too. */
  refreshWebsites(): void {
    void this.#websites?.refresh();
  }

  /**
   * Offers to allow a website that a response's page asked for.
   *
   * @param site - The website.
   */
  async offerSite(site: string): Promise<void> {
    await this.#websites?.refresh();
    this.#websites?.offer(site);
  }

  /**
   * Creates the group of settings for the tabs of the workspace.
   *
   * @param settings - The settings in use.
   * @returns The group.
   */
  #createTabs(settings: Settings): HTMLElement {
    const copies = this.#createCopiesRow();
    return createGroup(m.groupTabs(), [
      createChoiceRow(m.manyTabs(), m.manyTabsDescription(), {
        action: CHOICE_ROW.manyTabs,
        choices: MANY_TABS_CHOICES,
        labelOf: (choice) => MANY_TABS_LABELS[choice](),
        current: settings.manyTabs,
        onChoose: (manyTabs) => {
          this.#save({ manyTabs });
        },
      }),
      createChoiceRow(m.keepFileCopies(), m.keepFileCopiesDescription(), {
        ...ON_OFF,
        action: CHOICE_ROW.keepFileCopies,
        current: settings.keepFileCopies,
        onChoose: (keepFileCopies) => {
          this.#save({ keepFileCopies });
          if (!keepFileCopies) void clearCopies().then(copies.refresh);
        },
      }),
      copies.row,
    ]);
  }

  /**
   * Creates the group of settings for copied text.
   *
   * @param settings - The settings in use.
   * @returns The group.
   */
  #createCopying(settings: Settings): HTMLElement {
    return createGroup(m.groupCopy(), [
      createChoiceRow(m.copyIndentation(), m.copyIndentationDescription(), {
        action: CHOICE_ROW.indent,
        choices: INDENT_CHOICES,
        keyOf: (indent) => INDENTS[indent]?.key ?? indent,
        labelOf: (indent) => INDENTS[indent]?.label() ?? indent,
        current: settings.copyIndent,
        onChoose: (copyIndent) => {
          this.#save({ copyIndent });
        },
      }),
    ]);
  }

  /**
   * Creates the group of settings for searches. The number of searches per file can't be
   * changed while searches are not remembered.
   *
   * @param settings - The settings in use.
   * @returns The group.
   */
  #createSearching(settings: Settings): HTMLElement {
    const perFile = createNumberInput({
      value: settings.searchesPerFile,
      range: SEARCHES_PER_FILE_RANGE,
      step: 5,
      action: ACTION.searchesPerFile,
      label: m.searchesPerFile(),
      unit: m.unitSearches(),
      onChange: (searchesPerFile) => {
        this.#save({ searchesPerFile });
      },
    });
    const showRemembering = (remember: boolean): void => {
      const input = perFile.querySelector("input");
      if (!input) return;
      input.disabled = !remember;
      input.title = remember ? "" : m.rememberSearchesOff();
    };
    showRemembering(settings.rememberSearches);
    return createGroup(m.groupSearch(), [
      createChoiceRow(m.rememberSearches(), m.rememberSearchesDescription(), {
        ...ON_OFF,
        action: CHOICE_ROW.rememberSearches,
        current: settings.rememberSearches,
        onChoose: (rememberSearches) => {
          showRemembering(rememberSearches);
          this.#save({ rememberSearches });
        },
      }),
      createRow(m.searchesPerFile(), m.searchesPerFileDescription(), perFile),
      this.#createHistoryRow(),
    ]);
  }

  /**
   * Creates the group of settings for the log: how much is logged, whether the whole addresses
   * of files are, and the stored log.
   *
   * @param settings - The settings in use.
   * @returns The group.
   */
  #createLogging(settings: Settings): HTMLElement {
    return createGroup(m.groupLog(), [
      createChoiceRow(m.logLevel(), m.logLevelDescription(), {
        action: CHOICE_ROW.logLevel,
        choices: LOG_LEVEL_CHOICES,
        labelOf: (level) => LOG_LEVEL_LABELS[level](),
        current: settings.logLevel,
        onChoose: (logLevel) => {
          this.#save({ logLevel });
        },
      }),
      createChoiceRow(m.logFullAddresses(), m.logFullAddressesDescription(), {
        ...ON_OFF,
        action: CHOICE_ROW.logFullAddresses,
        current: settings.logFullAddresses,
        onChoose: (logFullAddresses) => {
          this.#save({ logFullAddresses });
        },
      }),
      this.#createLogRow(),
    ]);
  }

  /**
   * Creates the row that says how many entries the log holds, downloads it and clears it.
   *
   * @returns The row.
   */
  #createLogRow(): HTMLElement {
    const download = createButton({
      label: m.downloadLog(),
      action: ACTION.downloadLog,
      icon: "download",
      variant: "outline",
      onClick: () => {
        void downloadLog().then((count) => {
          log.info("Downloaded the log with {count} entries", { count });
          void showCount();
        });
      },
    });
    const clear = createButton({
      label: m.clearLog(),
      action: ACTION.clearLog,
      icon: "close",
      variant: "outline",
      onClick: () => {
        void clearLog().then(() => {
          void showCount();
          this.#confirm(m.logCleared());
        });
      },
    });
    const buttons = createElement("div", CLASS.optionButtons);
    buttons.append(download, clear);
    const row = createRow(m.storedLog(), "", buttons);
    const description = row.querySelector(`.${CLASS.optionDescription}`);
    const showCount = async (): Promise<void> => {
      const count = await countLog();
      if (description) description.textContent = logText(count);
      download.disabled = count === 0;
      clear.disabled = count === 0;
    };
    void showCount();
    return row;
  }

  /**
   * Creates the list of languages. Choosing one shows the page in it at once.
   *
   * @param current - The language in use.
   * @returns The list.
   */
  #createLanguageList(current: Language): HTMLElement {
    const select = createElement("select", [CLASS.input, CLASS.select]);
    select.dataset["action"] = ACTION.language;
    select.setAttribute("aria-label", m.language());
    for (const language of LANGUAGE_CHOICES) {
      const option = createElement("option", undefined, languageLabel(language));
      option.value = language;
      option.selected = language === current;
      select.appendChild(option);
    }
    select.addEventListener("change", () => {
      const language = LANGUAGE_CHOICES.find((choice) => choice === select.value);
      if (language === undefined) return;
      this.#save({ language });
      this.show(this.#settings);
      this.element.querySelector<HTMLElement>(actionSelector(ACTION.language))?.focus();
    });
    return select;
  }

  /**
   * Creates the row that says how many searches are stored and clears them.
   *
   * @returns The row.
   */
  #createHistoryRow(): HTMLElement {
    const clear = createButton({
      label: m.clearHistory(),
      action: ACTION.clearSearchHistory,
      icon: "close",
      variant: "outline",
      onClick: () => {
        void clearHistories().then(() => {
          void showCount();
          this.#confirm(m.historyCleared());
        });
      },
    });
    const row = createRow(m.searchHistory(), "", clear);
    const description = row.querySelector(`.${CLASS.optionDescription}`);
    const showCount = async (): Promise<void> => {
      const { searches, files } = countSearches(await loadHistories());
      if (description) description.textContent = searchHistoryText(searches, files);
      clear.disabled = searches === 0;
    };
    void showCount();
    return row;
  }

  /**
   * Creates the row that says how many copies of files are stored and clears them.
   *
   * @returns The row, and a function that shows the number again.
   */
  #createCopiesRow(): { readonly row: HTMLElement; readonly refresh: () => Promise<void> } {
    const clear = createButton({
      label: m.clearCopies(),
      action: ACTION.clearFileCopies,
      icon: "close",
      variant: "outline",
      onClick: () => {
        void clearCopies()
          .then(refresh)
          .then(() => {
            this.#confirm(m.copiesCleared());
          });
      },
    });
    const row = createRow(m.storedCopies(), "", clear);
    const description = row.querySelector(`.${CLASS.optionDescription}`);
    const refresh = async (): Promise<void> => {
      const { files, bytes } = await copyUsage();
      if (description) description.textContent = copiesText(files, bytes);
      clear.disabled = files === 0;
    };
    void refresh();
    return { row, refresh };
  }

  /**
   * Stores a change and says so in the header once it is stored.
   *
   * @param changes - The settings that changed.
   */
  #save(changes: Partial<UserSettings>): void {
    log.info("Changed the settings", { changes });
    this.#settings = { ...this.#settings, ...changes };
    void saveUserSettings(changes).then(() => {
      this.#confirm(m.saved());
    });
  }

  /**
   * Shows a short note in the header, which goes away a while after the last one.
   *
   * @remarks
   * A burst of changes, such as clicks through a switch, keeps one note shown instead of
   * stacking them, and screen readers read it once.
   *
   * @param text - The note.
   */
  #confirm(text: string): void {
    clearTimeout(this.#timer);
    if (this.#note.textContent !== text) this.#note.replaceChildren(createElement("span", undefined, text));
    this.#timer = setTimeout(() => {
      this.#note.replaceChildren();
    }, NOTE_MS);
  }
}

const page = new OptionsPage();
document.body.append(page.element);
void loadSettings().then((settings) => {
  startLogging({ script: SCRIPT.options, settings, keeping: "store" });
  page.show(settings);
  const site = new URLSearchParams(location.search).get(ALLOW_PARAMETER);
  if (site === null) return;
  // A reload shows the page as usual
  history.replaceState(null, "", location.pathname);
  void page.offerSite(site);
});
chrome.permissions.onAdded.addListener(() => {
  page.refreshWebsites();
});
chrome.permissions.onRemoved.addListener(() => {
  page.refreshWebsites();
});
