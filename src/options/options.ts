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
import { clearHistories, countSearches, loadHistories } from "../search-history"
import { DEFAULT_SETTINGS, type OpenDepth, type Settings, type Theme } from "../settings"
import {
  clearUserSettings,
  INDENT_CHOICES,
  LONG_VALUE_RANGE,
  loadSettings,
  OPEN_DEPTH_CHOICES,
  saveUserSettings,
  SEARCHES_PER_FILE_RANGE,
  STICKY_LINE_CHOICES,
  THEME_CHOICES,
  type UserSettings,
} from "../stored-settings"
import { CLASS } from "../view/classes"
import { createButton, createElement, setPressed } from "../view/dom"
import { pluralize } from "../view/plural"
import { applyTheme } from "../view/theme"

/** What each theme is called. */
const THEME_LABELS: Readonly<Record<Theme, string>> = { system: "System", light: "Light", dark: "Dark" }
/** What each indentation is called. */
const INDENT_LABELS: Readonly<Record<string, string>> = { "  ": "2 spaces", "    ": "4 spaces", "\t": "Tab" }

/**
 * Returns what a choice of how far files unfold is called.
 *
 * @param depth - The choice.
 * @returns Its label, such as `Auto` or `2`.
 */
function openDepthLabel(depth: OpenDepth): string {
  if (depth === "auto") return "Auto"
  return depth === "all" ? "All" : String(depth)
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
  readonly #list = createElement("div")
  readonly #saved = createElement("span", CLASS.savedNote)
  #timer: ReturnType<typeof setTimeout> | undefined

  /** Builds the parts of the page that do not depend on the settings. */
  constructor() {
    const header = createElement("header", CLASS.optionsHeader)
    const icon = createElement("img")
    icon.src = "icons/48.png"
    icon.alt = ""
    const title = createElement("div")
    title.append(createElement("h1", undefined, "Settings"), createElement("p", undefined, "Code Language Beautifier"))
    header.append(icon, title)

    this.#saved.setAttribute("role", "status")
    const reset = createButton({
      label: "Reset to defaults",
      action: "reset-settings",
      icon: "reset",
      variant: "outline",
      onClick: () => {
        void clearUserSettings().then(() => {
          this.show(DEFAULT_SETTINGS)
          this.#confirm("Defaults restored")
        })
      },
    })
    const footer = createElement("footer", CLASS.optionsFooter)
    footer.append(
      createElement(
        "p",
        undefined,
        "Settings and searches stay in this browser, on this device. The contents of files you open are " +
          "never stored or sent anywhere. " +
          "Changes apply to files you open or reload afterwards.",
      ),
      createElement("div", undefined),
    )
    footer.lastElementChild?.append(reset, this.#saved)
    this.element.append(header, this.#list, footer)
  }

  /**
   * Shows the controls for the settings.
   *
   * @param settings - The settings in use.
   */
  show(settings: Settings): void {
    applyTheme(document.documentElement, settings.theme)
    const perFile = this.#createNumberInput({
      value: settings.searchesPerFile,
      range: SEARCHES_PER_FILE_RANGE,
      step: 5,
      action: "searches-per-file",
      label: "Searches kept per file",
      unit: "searches",
      onChange: (searchesPerFile) => {
        this.#save({ searchesPerFile })
      },
    })
    const showRemembering = (remember: boolean): void => {
      const input = perFile.querySelector("input")
      if (!input) return
      input.disabled = !remember
      input.title = remember ? "" : "Turn Remember searches on to keep searches"
    }
    showRemembering(settings.rememberSearches)
    this.#list.replaceChildren(
      createGroup("Appearance", [
        createRow(
          "Theme",
          "System follows the light or dark setting of the browser and the system.",
          createChoices(
            "Theme",
            "theme",
            THEME_CHOICES,
            (theme) => THEME_LABELS[theme],
            settings.theme,
            (theme) => {
              applyTheme(document.documentElement, theme)
              this.#save({ theme })
            },
          ),
        ),
        createRow(
          "Wrap long lines",
          "Whether long lines wrap when a file opens. The Wrap button switches it for the open file.",
          createChoices(
            "Wrap long lines",
            "wrap-lines",
            [true, false],
            (wrap) => (wrap ? "On" : "Off"),
            settings.wrapLines,
            (wrapLines) => {
              this.#save({ wrapLines })
            },
          ),
        ),
        createRow(
          "Pinned tags",
          "How many opening tags of the elements around the top of the window stay pinned under the toolbar.",
          createChoices(
            "Pinned tags",
            "pinned-tags",
            STICKY_LINE_CHOICES,
            (lines) => (lines === 0 ? "Off" : String(lines)),
            settings.stickyHeaderLines,
            (stickyHeaderLines) => {
              this.#save({ stickyHeaderLines })
            },
          ),
        ),
      ]),
      createGroup("Opening files", [
        createRow(
          "Unfold when a file opens",
          "Auto unfolds as many levels as fit in about 3,000 lines. All unfolds everything and draws far parts in the background.",
          createChoices(
            "Unfold when a file opens",
            "open-depth",
            OPEN_DEPTH_CHOICES,
            openDepthLabel,
            settings.openDepth,
            (openDepth) => {
              this.#save({ openDepth })
            },
          ),
        ),
        createRow(
          "Shorten values longer than",
          "Longer values show their start and a badge that shows the rest. Copy always copies the whole value.",
          this.#createNumberInput({
            value: settings.longValueLength,
            range: LONG_VALUE_RANGE,
            step: 100,
            action: "long-value-length",
            label: "Shorten values longer than this many characters",
            unit: "characters",
            onChange: (longValueLength) => {
              this.#save({ longValueLength })
            },
          }),
        ),
      ]),
      createGroup("Copy", [
        createRow(
          "Copy indentation",
          "How Copy indents each level of the formatted text.",
          createChoices(
            "Copy indentation",
            "indent",
            INDENT_CHOICES,
            (indent) => INDENT_LABELS[indent] ?? indent,
            settings.copyIndent,
            (copyIndent) => {
              this.#save({ copyIndent })
            },
          ),
        ),
      ]),
      createGroup("Search", [
        createRow(
          "Remember searches",
          "Searches run with Enter are offered again under the search box: the file's own first, then recent ones from other files. Never in private windows.",
          createChoices(
            "Remember searches",
            "remember-searches",
            [true, false],
            (remember) => (remember ? "On" : "Off"),
            settings.rememberSearches,
            (rememberSearches) => {
              showRemembering(rememberSearches)
              this.#save({ rememberSearches })
            },
          ),
        ),
        createRow("Searches kept per file", "Each file keeps its newest searches. Older ones are dropped.", perFile),
        this.#createHistoryRow(),
      ]),
    )
  }

  /**
   * Creates the row that says how many searches are stored and clears them.
   *
   * @returns The row.
   */
  #createHistoryRow(): HTMLElement {
    const clear = createButton({
      label: "Clear history",
      action: "clear-search-history",
      icon: "close",
      variant: "outline",
      onClick: () => {
        void clearHistories().then(() => {
          void showCount()
          this.#confirm("Search history cleared")
        })
      },
    })
    const row = createRow("Search history", "", clear)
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
    void saveUserSettings(changes).then(() => {
      this.#confirm("Saved")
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
  if (searches === 0) return "No searches are stored."
  return `${pluralize(searches, "search", "searches")} in ${pluralize(files, "file")} ${searches === 1 ? "is" : "are"} stored.`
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
 * @param action - The start of each button's action name, followed by its label.
 * @param choices - The choices, in the order they are shown.
 * @param labelOf - Returns what a choice is called.
 * @param current - The choice in use.
 * @param onChoose - Called with the choice that was clicked.
 * @returns The switch.
 */
function createChoices<T>(
  label: string,
  action: string,
  choices: readonly T[],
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
      action: `${action}-${labelOf(choice).toLowerCase().replace(/\s+/g, "-")}`,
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
