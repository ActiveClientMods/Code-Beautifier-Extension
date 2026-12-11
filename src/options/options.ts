/**
 * Code Language Beautifier settings page.
 *
 * @remarks
 * Opened from the extension's Details page or its menu. It changes a few settings, stored with
 * `chrome.storage.local` so they stay on this device. Files that open or reload afterwards use
 * them. It is built from the same tokens, buttons and switches as the viewer.
 *
 * @packageDocumentation
 */
import { LANGUAGE_CHOICES, type Language, useLanguage } from "../shared/i18n"
import { m } from "../paraglide/messages"
import { clearHistories, countSearches, loadHistories } from "../view/search/search-history"
import {
  DEFAULT_SETTINGS,
  MANY_TABS_CHOICES,
  type ManyTabs,
  OPEN_DEPTH_CHOICES,
  OPEN_FILES_IN_CHOICES,
  type OpenDepth,
  type OpenFilesIn,
  type Settings,
  THEME_CHOICES,
  type Theme,
} from "../settings/settings"
import {
  clearUserSettings,
  INDENT_CHOICES,
  LONG_VALUE_RANGE,
  loadSettings,
  saveUserSettings,
  SEARCHES_PER_FILE_RANGE,
  STICKY_LINE_CHOICES,
  type UserSettings,
} from "../settings/stored-settings"
import { CLASS } from "../view/classes"
import { createButton, createElement, setPressed } from "../view/dom"
import { applyTheme } from "../view/theme"
import { clearCopies, copyUsage } from "../workspace/storage/file-copies"

/** Returns what each theme is called. */
const THEME_LABELS: Readonly<Record<Theme, () => string>> = {
  system: m.themeSystem,
  light: m.themeLight,
  dark: m.themeDark,
}
/** Returns what each place where files open is called. */
const OPEN_FILES_IN_LABELS: Readonly<Record<OpenFilesIn, () => string>> = {
  "own-tab": m.openFilesInOwnTab,
  workspace: m.openFilesInWorkspace,
}
/** Returns what each way of fitting many tabs is called. */
const MANY_TABS_LABELS: Readonly<Record<ManyTabs, () => string>> = {
  shrink: m.manyTabsShrink,
  scroll: m.manyTabsScroll,
  wrap: m.manyTabsWrap,
}
/** The action names and labels of the indentations. */
const INDENTS: Readonly<Record<string, { readonly key: string; readonly label: () => string }>> = {
  "  ": { key: "2-spaces", label: m.indentTwoSpaces },
  "    ": { key: "4-spaces", label: m.indentFourSpaces },
  "\t": { key: "tab", label: m.indentTab },
}

/**
 * Returns what a choice of how far files unfold is called.
 *
 * @param depth - The choice.
 * @returns Its label, such as `Auto` or `2`.
 */
function openDepthLabel(depth: OpenDepth): string {
  if (depth === "auto") return m.depthAuto()
  return depth === "all" ? m.depthAll() : String(depth)
}

/**
 * Returns the action name of an on or off choice.
 *
 * @param on - The choice.
 * @returns `on` or `off`.
 */
function onOffKey(on: boolean): string {
  return on ? "on" : "off"
}

/**
 * Returns what an on or off choice is called.
 *
 * @param on - The choice.
 * @returns `On` or `Off`, in the language of the page.
 */
function onOffLabel(on: boolean): string {
  return on ? m.on() : m.off()
}

/**
 * Returns what a language is called in the list of languages: its own name, or Browser.
 *
 * @param language - The language.
 * @returns For example `Deutsch`.
 */
function languageLabel(language: Language): string {
  if (language === "auto") return m.languageBrowser()
  const name = new Intl.DisplayNames([language], { type: "language" }).of(language) ?? language
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1)
}

/** A field for a whole number on the settings page. */
interface NumberField {
  /** The number in use. */
  readonly value: number
  /** The smallest and the largest number allowed. Others are moved into the range. */
  readonly range: { readonly min: number; readonly max: number }
  /** How far the arrows of the field change the number. */
  readonly step: number
  /** Names the field in its `data-action` attribute, which the tests use to find it. */
  readonly action: string
  /** Its name, for screen readers. */
  readonly label: string
  /** The unit shown after it. */
  readonly unit: string
  /** Called with a new number, already within the range. */
  readonly onChange: (value: number) => void
}

/** The settings page: groups of settings with one row each, and a footer with a note and the reset button. */
class OptionsPage {
  readonly element = createElement("main", CLASS.options)
  readonly #saved = createElement("span", CLASS.savedNote)
  #timer: ReturnType<typeof setTimeout> | undefined
  /** The settings in use, with the changes made on the page. */
  #settings: Settings = DEFAULT_SETTINGS

  /** Creates the page. It stays empty until {@link OptionsPage.show} is called. */
  constructor() {
    this.#saved.setAttribute("role", "status")
  }

  /**
   * Shows the page for the settings, in the language they choose.
   *
   * @param settings - The settings in use.
   */
  show(settings: Settings): void {
    this.#settings = settings
    useLanguage(settings.language)
    document.title = m.settingsPageTitle()
    applyTheme(document.documentElement, settings.theme)
    this.element.replaceChildren(createHeader(), this.#createList(settings), this.#createFooter())
  }

  /**
   * Creates the note about where settings are kept and the reset button.
   *
   * @returns The footer.
   */
  #createFooter(): HTMLElement {
    const reset = createButton({
      label: m.resetDefaults(),
      action: "reset-settings",
      icon: "reset",
      variant: "outline",
      onClick: () => {
        // Stored copies are off by default, so none may stay
        void Promise.all([clearUserSettings(), clearCopies()]).then(() => {
          this.show(DEFAULT_SETTINGS)
          this.#confirm(m.defaultsRestored())
        })
      },
    })
    const footer = createElement("footer", CLASS.optionsFooter)
    const actions = createElement("div")
    actions.append(reset, this.#saved)
    footer.append(createElement("p", undefined, m.privacyNote()), actions)
    return footer
  }

  /**
   * Creates the groups of settings.
   *
   * @param settings - The settings in use.
   * @returns The groups, in one element.
   */
  #createList(settings: Settings): HTMLElement {
    const perFile = this.#createNumberInput({
      value: settings.searchesPerFile,
      range: SEARCHES_PER_FILE_RANGE,
      step: 5,
      action: "searches-per-file",
      label: m.searchesPerFile(),
      unit: m.unitSearches(),
      onChange: (searchesPerFile) => {
        this.#save({ searchesPerFile })
      },
    })
    const showRemembering = (remember: boolean): void => {
      const input = perFile.querySelector("input")
      if (!input) return
      input.disabled = !remember
      input.title = remember ? "" : m.rememberSearchesOff()
    }
    showRemembering(settings.rememberSearches)
    const copies = this.#createCopiesRow()
    const list = createElement("div")
    list.append(
      createGroup(m.groupAppearance(), [
        createRow(m.language(), m.languageDescription(), this.#createLanguageList(settings.language)),
        createRow(
          m.theme(),
          m.themeDescription(),
          createChoices(
            m.theme(),
            "theme",
            THEME_CHOICES,
            String,
            (theme) => THEME_LABELS[theme](),
            settings.theme,
            (theme) => {
              applyTheme(document.documentElement, theme)
              this.#save({ theme })
            },
          ),
        ),
        createRow(
          m.wrapLines(),
          m.wrapDescription(),
          createChoices(
            m.wrapLines(),
            "wrap-lines",
            [true, false],
            onOffKey,
            onOffLabel,
            settings.wrapLines,
            (wrapLines) => {
              this.#save({ wrapLines })
            },
          ),
        ),
        createRow(
          m.pinnedTags(),
          m.pinnedTagsDescription(),
          createChoices(
            m.pinnedTags(),
            "pinned-tags",
            STICKY_LINE_CHOICES,
            (lines) => (lines === 0 ? "off" : String(lines)),
            (lines) => (lines === 0 ? m.off() : String(lines)),
            settings.stickyHeaderLines,
            (stickyHeaderLines) => {
              this.#save({ stickyHeaderLines })
            },
          ),
        ),
      ]),
      createGroup(m.groupOpening(), [
        createRow(
          m.openFilesIn(),
          m.openFilesInDescription(),
          createChoices(
            m.openFilesIn(),
            "open-files-in",
            OPEN_FILES_IN_CHOICES,
            String,
            (place) => OPEN_FILES_IN_LABELS[place](),
            settings.openFilesIn,
            (openFilesIn) => {
              this.#save({ openFilesIn })
            },
          ),
        ),
        createRow(
          m.unfoldOnOpen(),
          m.unfoldOnOpenDescription(),
          createChoices(
            m.unfoldOnOpen(),
            "open-depth",
            OPEN_DEPTH_CHOICES,
            String,
            openDepthLabel,
            settings.openDepth,
            (openDepth) => {
              this.#save({ openDepth })
            },
          ),
        ),
        createRow(
          m.shortenValues(),
          m.shortenValuesDescription(),
          this.#createNumberInput({
            value: settings.longValueLength,
            range: LONG_VALUE_RANGE,
            step: 100,
            action: "long-value-length",
            label: m.shortenValuesLabel(),
            unit: m.unitCharacters(),
            onChange: (longValueLength) => {
              this.#save({ longValueLength })
            },
          }),
        ),
        createRow(
          m.hideLongValues(),
          m.hideLongValuesDescription(),
          createChoices(
            m.hideLongValues(),
            "hide-long-values",
            [true, false],
            onOffKey,
            onOffLabel,
            settings.hideLongValues,
            (hideLongValues) => {
              this.#save({ hideLongValues })
            },
          ),
        ),
      ]),
      createGroup(m.groupTabs(), [
        createRow(
          m.manyTabs(),
          m.manyTabsDescription(),
          createChoices(
            m.manyTabs(),
            "many-tabs",
            MANY_TABS_CHOICES,
            String,
            (choice) => MANY_TABS_LABELS[choice](),
            settings.manyTabs,
            (manyTabs) => {
              this.#save({ manyTabs })
            },
          ),
        ),
        createRow(
          m.keepFileCopies(),
          m.keepFileCopiesDescription(),
          createChoices(
            m.keepFileCopies(),
            "keep-file-copies",
            [true, false],
            onOffKey,
            onOffLabel,
            settings.keepFileCopies,
            (keepFileCopies) => {
              this.#save({ keepFileCopies })
              if (!keepFileCopies) void clearCopies().then(copies.refresh)
            },
          ),
        ),
        copies.row,
      ]),
      createGroup(m.groupCopy(), [
        createRow(
          m.copyIndentation(),
          m.copyIndentationDescription(),
          createChoices(
            m.copyIndentation(),
            "indent",
            INDENT_CHOICES,
            (indent) => INDENTS[indent]?.key ?? indent,
            (indent) => INDENTS[indent]?.label() ?? indent,
            settings.copyIndent,
            (copyIndent) => {
              this.#save({ copyIndent })
            },
          ),
        ),
      ]),
      createGroup(m.groupSearch(), [
        createRow(
          m.rememberSearches(),
          m.rememberSearchesDescription(),
          createChoices(
            m.rememberSearches(),
            "remember-searches",
            [true, false],
            onOffKey,
            onOffLabel,
            settings.rememberSearches,
            (rememberSearches) => {
              showRemembering(rememberSearches)
              this.#save({ rememberSearches })
            },
          ),
        ),
        createRow(m.searchesPerFile(), m.searchesPerFileDescription(), perFile),
        this.#createHistoryRow(),
      ]),
    )
    return list
  }

  /**
   * Creates the list of languages. Choosing one shows the page in it at once.
   *
   * @param current - The language in use.
   * @returns The list.
   */
  #createLanguageList(current: Language): HTMLElement {
    const select = createElement("select", [CLASS.input, CLASS.select])
    select.dataset["action"] = "language"
    select.setAttribute("aria-label", m.language())
    for (const language of LANGUAGE_CHOICES) {
      const option = createElement("option", undefined, languageLabel(language))
      option.value = language
      option.selected = language === current
      select.appendChild(option)
    }
    select.addEventListener("change", () => {
      const language = LANGUAGE_CHOICES.find((choice) => choice === select.value)
      if (language === undefined) return
      this.#save({ language })
      this.show(this.#settings)
      this.element.querySelector<HTMLElement>("[data-action='language']")?.focus()
    })
    return select
  }

  /**
   * Creates the row that says how many searches are stored and clears them.
   *
   * @returns The row.
   */
  #createHistoryRow(): HTMLElement {
    const clear = createButton({
      label: m.clearHistory(),
      action: "clear-search-history",
      icon: "close",
      variant: "outline",
      onClick: () => {
        void clearHistories().then(() => {
          void showCount()
          this.#confirm(m.historyCleared())
        })
      },
    })
    const row = createRow(m.searchHistory(), "", clear)
    const description = row.querySelector(`.${CLASS.optionDescription}`)
    const showCount = async (): Promise<void> => {
      const { searches, files } = countSearches(await loadHistories())
      if (description) description.textContent = searchHistoryText(searches, files)
      clear.disabled = searches === 0
    }
    void showCount()
    return row
  }

  /**
   * Creates the row that says how many copies of files are stored and clears them.
   *
   * @returns The row, and a function that shows the number again.
   */
  #createCopiesRow(): { readonly row: HTMLElement; readonly refresh: () => Promise<void> } {
    const clear = createButton({
      label: m.clearCopies(),
      action: "clear-file-copies",
      icon: "close",
      variant: "outline",
      onClick: () => {
        void clearCopies()
          .then(refresh)
          .then(() => {
            this.#confirm(m.copiesCleared())
          })
      },
    })
    const row = createRow(m.storedCopies(), "", clear)
    const description = row.querySelector(`.${CLASS.optionDescription}`)
    const refresh = async (): Promise<void> => {
      const { files, bytes } = await copyUsage()
      if (description) description.textContent = copiesText(files, bytes)
      clear.disabled = files === 0
    }
    void refresh()
    return { row, refresh }
  }

  /**
   * Creates a field for a whole number, with its unit after it.
   *
   * @param field - The number in use, its range, its step, its action name, its name for
   *   screen readers, its unit and what to do with a new number.
   * @returns The field with its unit.
   */
  #createNumberInput(field: NumberField): HTMLElement {
    const { value, range, step, action, label, unit, onChange } = field
    const input = createElement("input", CLASS.input)
    input.type = "number"
    input.min = String(range.min)
    input.max = String(range.max)
    input.step = String(step)
    input.value = String(value)
    input.dataset["action"] = action
    input.setAttribute("aria-label", label)
    input.addEventListener("change", () => {
      const typed = Math.round(Number(input.value))
      const number = Number.isFinite(typed) ? Math.min(range.max, Math.max(range.min, typed)) : value
      input.value = String(number)
      onChange(number)
    })
    const holder = createElement("label")
    holder.append(input, createElement("span", undefined, unit))
    return holder
  }

  /**
   * Stores a change and says so.
   *
   * @param changes - The settings that changed.
   */
  #save(changes: Partial<UserSettings>): void {
    this.#settings = { ...this.#settings, ...changes }
    void saveUserSettings(changes).then(() => {
      this.#confirm(m.saved())
    })
  }

  /**
   * Shows a short note next to the reset button, which goes away by itself.
   *
   * @param text - The note.
   */
  #confirm(text: string): void {
    clearTimeout(this.#timer)
    this.#saved.textContent = ""
    requestAnimationFrame(() => {
      this.#saved.textContent = text
    })
    this.#timer = setTimeout(() => {
      this.#saved.textContent = ""
    }, DEFAULT_SETTINGS.copyFeedbackMs * 2)
  }
}

/**
 * Says how many searches are stored.
 *
 * @param searches - The number of searches.
 * @param files - The number of files they belong to.
 * @returns For example "34 searches in 6 files are stored", or that none are.
 */
function searchHistoryText(searches: number, files: number): string {
  if (searches === 0) return m.noSearchesStored()
  return m.searchesStored({ searches, files })
}

/**
 * Says how many copies of files are stored, and their size.
 *
 * @param files - The number of copies.
 * @param bytes - Their size in bytes.
 * @returns For example "3 files are stored, 1.2 MB in all", or that none are.
 */
function copiesText(files: number, bytes: number): string {
  if (files === 0) return m.noCopiesStored()
  const size =
    bytes < 1_000_000
      ? m.sizeKilobytes({ size: Math.max(1, Math.round(bytes / 1000)) })
      : m.sizeMegabytes({ size: bytes / 1_000_000 })
  return m.copiesStored({ count: files, size })
}

/**
 * Creates the heading of the page, with the icon and the name of the extension.
 *
 * @returns The header.
 */
function createHeader(): HTMLElement {
  const header = createElement("header", CLASS.optionsHeader)
  const icon = createElement("img")
  icon.src = "icons/48.png"
  icon.alt = ""
  const title = createElement("div")
  title.append(
    createElement("h1", undefined, m.settingsTitle()),
    createElement("p", undefined, "Code Language Beautifier"),
  )
  header.append(icon, title)
  return header
}

/**
 * Creates a group of settings: a heading over a card with one row per setting.
 *
 * @param title - The heading.
 * @param rows - The rows.
 * @returns The group.
 */
function createGroup(title: string, rows: readonly HTMLElement[]): HTMLElement {
  const group = createElement("section", CLASS.optionsGroup)
  const list = createElement("div", CLASS.optionsList)
  list.append(...rows)
  group.append(createElement("h2", CLASS.optionsGroupTitle, title), list)
  return group
}

/**
 * Creates a row with a setting's name, what it does and its control.
 *
 * @param title - The name.
 * @param description - What it does.
 * @param control - The switch or field.
 * @returns The row.
 */
function createRow(title: string, description: string, control: HTMLElement): HTMLElement {
  const row = createElement("section", CLASS.option)
  const text = createElement("div", CLASS.optionText)
  text.append(createElement("h2", CLASS.optionTitle, title), createElement("p", CLASS.optionDescription, description))
  const holder = createElement("div", CLASS.optionControl)
  holder.append(control)
  row.append(text, holder)
  return row
}

/**
 * Creates a segmented switch with one button per choice, like the Formatted / Source switch.
 *
 * @typeParam T - The type of the choices.
 * @param label - The name of the switch, for screen readers.
 * @param action - The start of each button's action name, followed by the choice's key.
 * @param choices - The choices, in the order they are shown.
 * @param keyOf - Returns a choice's key, the same in every language, such as `on`.
 * @param labelOf - Returns what a choice is called.
 * @param current - The choice in use.
 * @param onChoose - Called with the choice that was clicked.
 * @returns The switch.
 */
function createChoices<T>(
  label: string,
  action: string,
  choices: readonly T[],
  keyOf: (choice: T) => string,
  labelOf: (choice: T) => string,
  current: T,
  onChoose: (choice: T) => void,
): HTMLElement {
  const group = createElement("span", CLASS.segmented)
  group.setAttribute("role", "group")
  group.setAttribute("aria-label", label)
  group.style.setProperty("--segment-count", String(choices.length))
  const select = (index: number): void => {
    buttons.forEach((button, i) => {
      setPressed(button, i === index)
    })
    group.style.setProperty("--segment-index", String(index))
  }
  const buttons = choices.map((choice, index) =>
    createButton({
      label: labelOf(choice),
      action: `${action}-${keyOf(choice)}`,
      onClick: () => {
        select(index)
        onChoose(choice)
      },
    }),
  )
  select(Math.max(0, choices.indexOf(current)))
  group.append(...buttons)
  return group
}

const page = new OptionsPage()
document.body.append(page.element)
void loadSettings().then((settings) => {
  page.show(settings)
})
