import { type CompareLayout, countChanges, layOutRows, type Row, type Rows } from "../../diff/rows"
import { type Diff, diffSequences } from "../../diff/sequence-diff"
import { diffWords, type Span, type WordChanges } from "../../diff/word-diff"
import { Formatter } from "../../formats/core/formatter"
import type { OpenedFile } from "../../formats/core/language"
import type { Token } from "../../formats/core/token-sink"
import { m } from "../../paraglide/messages"
import type { Settings } from "../../settings/settings"
import { CLASS } from "../../view/classes"
import type { Component } from "../../view/component"
import { appendSpan, createButton, createDivider, createElement, setPressed } from "../../view/dom"
import { createIcon } from "../../view/icons"
import { TOKEN_CLASSES } from "../../view/tree/dom-token-sink"
import { appendMoreBadge, expandLongValue, type LongValueSettings, shortenValue } from "../../view/tree/long-values"
import type { CompareText } from "../state/workspace"

/** One of the two files of a comparison. */
export interface CompareSide {
  readonly file: OpenedFile<object>
  /** What the file's tab is called. */
  readonly label: string
}

/** What the user changed about a comparison. */
export interface ComparisonChange {
  readonly layout?: CompareLayout
  readonly text?: CompareText
  readonly swap?: boolean
}

/** What a {@link CompareView} shows and whom it tells about changes. */
export interface CompareViewOptions {
  /** The file shown on the left, or as removed lines. */
  readonly left: CompareSide
  /** The file shown on the right, or as added lines. */
  readonly right: CompareSide
  readonly layout: CompareLayout
  readonly text: CompareText
  /** The indentation of the formatted text and how long values are shortened. */
  readonly settings: Settings
  /**
   * Called after the user changed the layout or the text, or asked to swap the files. The view
   * changes its layout and text itself. Swapping is left to the owner.
   */
  readonly onChange: (change: ComparisonChange) => void
}

/** The lines of both files in one of the texts that can be compared, and how they differ. */
interface Compared {
  readonly lines: readonly [left: readonly (readonly Token[])[], right: readonly (readonly Token[])[]]
  readonly texts: readonly [left: readonly string[], right: readonly string[]]
  readonly diff: Diff
  /** The keys of the unchanged runs shown in full. */
  readonly expanded: Set<number>
}

/** A run of rows drawn together. Rows far off screen are drawn once they come near it. */
interface Chunk {
  readonly element: HTMLElement
  readonly start: number
  readonly end: number
  written: boolean
}

/** How many rows go into one chunk. */
const CHUNK_ROWS = 200

/** How many rows are drawn at once. The others wait until they come near the screen. */
const EAGER_ROWS = 1000

/** How the rows of each kind are marked. */
const ROW_CLASSES = { removed: CLASS.diffRemoved, added: CLASS.diffAdded } as const

/** How many columns a tab takes, as `tab-size` in base.css. */
const TAB_SIZE = 4

/** How far wrapped parts of a line go in at most, in columns, so a deep line keeps room for its text. */
const MAX_HANG = 40

/**
 * Shows how the files of two tabs differ, side by side or inline, like a diff in git or an editor.
 *
 * @remarks
 * It compares the formatted text of both files, laid out as the view shows it and with its
 * colours, or their source text. Unchanged lines are hidden but for a few around each change,
 * and changed words are marked within changed lines. F7 and Shift+F7 go to the next and the
 * previous change.
 *
 * Like a {@link Viewer}, it shares the page with other views, and only the one in front is
 * shown and handles the keys.
 */
export class CompareView implements Component {
  readonly element = createElement("div", [CLASS.view, CLASS.compare])
  readonly #lifetime = new AbortController()
  #isActive = true
  #scroll = { left: 0, top: 0 }
  readonly #left: CompareSide
  readonly #right: CompareSide
  readonly #settings: Settings
  readonly #onChange: (change: ComparisonChange) => void
  #layout: CompareLayout
  #text: CompareText
  readonly #compared = new Map<CompareText, Compared>()
  #rows: Rows = { rows: [], changes: [] }
  #chunks: Chunk[] = []
  readonly #chunkOf = new WeakMap<Element, Chunk>()
  /** The changed words of pairs of lines, by their line numbers, while the rows stay the same. */
  #words = new Map<string, WordChanges>()
  /** The change last gone to, as an index into the changes, or -1 for none. */
  #current = -1
  readonly #observer: IntersectionObserver | null
  readonly #counts = createElement("span", [CLASS.stats, CLASS.changeCounts])
  readonly #position = createElement("span", CLASS.changePosition)
  readonly #previous: HTMLButtonElement
  readonly #next: HTMLButtonElement
  readonly #layoutButtons: ReadonlyMap<CompareLayout, HTMLButtonElement>
  readonly #textButtons: ReadonlyMap<CompareText, HTMLButtonElement>
  readonly #note = createElement("p", CLASS.compareNote)
  readonly #head = createElement("div", CLASS.compareHead)
  readonly #body = createElement("div", CLASS.compareRows)

  /**
   * Compares two files. Its owner puts its element into the page.
   *
   * @param options - The files, how they are shown, and whom to tell about changes.
   */
  constructor({ left, right, layout, text, settings, onChange }: CompareViewOptions) {
    this.#left = left
    this.#right = right
    this.#settings = settings
    this.#onChange = onChange
    this.#layout = layout
    this.#text = text
    const { signal } = this.#lifetime
    this.#observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                const chunk = this.#chunkOf.get(entry.target)
                if (entry.isIntersecting && chunk) this.#write(chunk)
              }
            },
            { rootMargin: "1000px 0px" },
          )
        : null

    this.#previous = createButton({
      label: m.previousChange(),
      action: "previous-change",
      icon: "chevronUp",
      iconOnly: true,
      onClick: () => {
        this.step(-1)
      },
    })
    this.#next = createButton({
      label: m.nextChange(),
      action: "next-change",
      icon: "chevronDown",
      iconOnly: true,
      onClick: () => {
        this.step(1)
      },
    })
    this.#layoutButtons = new Map([
      [
        "split",
        createChoice(m.compareSideBySide(), m.compareSideBySideTitle(), "compare-side-by-side", () => {
          this.#setLayout("split")
        }),
      ],
      [
        "inline",
        createChoice(m.compareInline(), m.compareInlineTitle(), "compare-inline", () => {
          this.#setLayout("inline")
        }),
      ],
    ])
    this.#textButtons = new Map([
      [
        "formatted",
        createChoice(m.viewFormatted(), m.compareFormattedTitle(), "compare-formatted", () => {
          this.#setText("formatted")
        }),
      ],
      [
        "source",
        createChoice(m.viewSource(), m.compareSourceTitle(), "compare-source", () => {
          this.#setText("source")
        }),
      ],
    ])
    this.element.append(this.#createToolbar(), this.#note, this.#head, this.#body)
    this.#body.addEventListener("click", (event) => {
      const badge = event.target instanceof Element ? event.target.closest(`.${CLASS.more}`) : null
      if (badge) expandLongValue(badge)
    })
    document.addEventListener(
      "keydown",
      (event) => {
        if (!this.#isActive || event.key !== "F7" || event.ctrlKey || event.altKey || event.metaKey) return
        event.preventDefault()
        this.step(event.shiftKey ? -1 : 1)
      },
      { signal },
    )
    this.#render()
  }

  /**
   * Goes to the next or the previous change, from the last one to the first and back.
   *
   * @param direction - 1 for the next change, -1 for the previous one.
   */
  step(direction: 1 | -1): void {
    const count = this.#rows.changes.length
    if (count === 0) return
    const from = this.#current < 0 ? (direction > 0 ? -1 : 0) : this.#current
    this.#current = (from + direction + count) % count
    this.#markCurrent(true)
    this.#showStatus()
  }

  /** Brings the view to the front: shows it and scrolls back to where it was. */
  activate(): void {
    if (this.#isActive || this.#lifetime.signal.aborted) return
    this.#isActive = true
    this.element.hidden = false
    scrollTo({ ...this.#scroll, behavior: "instant" })
  }

  /** Sends the view to the background: remembers where the page is scrolled and hides the view. */
  deactivate(): void {
    if (!this.#isActive) return
    this.#isActive = false
    this.#scroll = { left: scrollX, top: scrollY }
    this.element.hidden = true
  }

  /** Closes the view: takes it out of the page and stops everything it listens to. */
  dispose(): void {
    this.deactivate()
    this.#lifetime.abort()
    this.#observer?.disconnect()
    this.element.remove()
  }

  /**
   * Creates the toolbar: the names of the files, how many lines changed, the switches and the
   * buttons that go from change to change.
   *
   * @returns The toolbar.
   */
  #createToolbar(): HTMLElement {
    const toolbar = createElement("div", CLASS.toolbar)
    const title = createElement("div", CLASS.toolbarTitle)
    const names = `${this.#left.label} ↔ ${this.#right.label}`
    const name = createElement("span", CLASS.fileName, names)
    name.title = names
    title.append(createIcon("compare"), name, this.#counts)
    const controls = createElement("div", CLASS.toolbarControls)
    controls.append(
      createSegmented(m.compareLayoutSwitch(), [...this.#layoutButtons.values()]),
      createSegmented(m.compareTextSwitch(), [...this.#textButtons.values()]),
      createButton({
        label: m.swapSides(),
        action: "swap-sides",
        icon: "swap",
        iconOnly: true,
        onClick: () => {
          this.#onChange({ swap: true })
        },
      }),
      createDivider(),
      this.#position,
      this.#previous,
      this.#next,
    )
    this.#position.setAttribute("aria-live", "polite")
    toolbar.append(title, controls)
    return toolbar
  }

  /**
   * Shows the files side by side or inline.
   *
   * @param layout - The layout.
   */
  #setLayout(layout: CompareLayout): void {
    if (layout === this.#layout) return
    this.#layout = layout
    this.#render()
    if (this.#current >= 0) this.#markCurrent(true)
    this.#onChange({ layout })
  }

  /**
   * Compares the formatted text of the files or their source text.
   *
   * @param text - The text.
   */
  #setText(text: CompareText): void {
    if (text === this.#text) return
    this.#text = text
    this.#current = -1
    this.#render()
    scrollTo({ top: 0, left: 0, behavior: "instant" })
    this.#onChange({ text })
  }

  /**
   * Shows an unchanged run in full, in place of the row that hid it.
   *
   * @param key - The key of the run.
   */
  #expand(key: number): void {
    this.#comparedNow().expanded.add(key)
    this.#render()
    if (this.#current >= 0) this.#markCurrent(false)
  }

  /**
   * Returns the lines of both files in the text compared now, comparing them the first time.
   *
   * @returns The lines and how they differ.
   */
  #comparedNow(): Compared {
    const known = this.#compared.get(this.#text)
    if (known) return known
    const linesOf = ({ file }: CompareSide): Token[][] =>
      this.#text === "formatted"
        ? new Formatter(file.syntax, this.#settings.copyIndent).tokenLines(file.nodes)
        : file.sourceText.split(/\r\n|\r|\n/).map((line) => (line === "" ? [] : [{ kind: "plain", text: line }]))
    const lines = [linesOf(this.#left), linesOf(this.#right)] as const
    const textOf = (tokens: readonly Token[]): string => tokens.map((token) => token.text).join("")
    const texts = [lines[0].map(textOf), lines[1].map(textOf)] as const
    const compared: Compared = { lines, texts, diff: diffSequences(texts[0], texts[1]), expanded: new Set() }
    this.#compared.set(this.#text, compared)
    return compared
  }

  /** Lays out the rows again and draws those near the start, with the toolbar and the note. */
  #render(): void {
    const compared = this.#comparedNow()
    this.#rows = layOutRows(compared.diff.runs, this.#layout, compared.expanded)
    this.#words = new Map()
    this.#observer?.disconnect()
    this.#chunks = []
    const lineCount = Math.max(compared.lines[0].length, compared.lines[1].length, 1)
    this.element.style.setProperty("--number-width", `${String(String(lineCount).length)}ch`)
    this.element.dataset["layout"] = this.#layout
    const chunks = document.createDocumentFragment()
    const { rows } = this.#rows
    for (let start = 0; start < rows.length; start += CHUNK_ROWS) {
      const end = Math.min(start + CHUNK_ROWS, rows.length)
      const chunk: Chunk = { element: createElement("div", CLASS.compareChunk), start, end, written: false }
      chunk.element.style.setProperty("--chunk-rows", String(end - start))
      this.#chunks.push(chunk)
      this.#chunkOf.set(chunk.element, chunk)
      if (start < EAGER_ROWS || !this.#observer) {
        this.#write(chunk)
      } else {
        chunk.element.classList.add(CLASS.unwrittenChunk)
        this.#observer.observe(chunk.element)
      }
      chunks.appendChild(chunk.element)
    }
    this.#body.replaceChildren(chunks)
    this.#head.replaceChildren(
      createSideLabel(this.#left.label, "removed"),
      createSideLabel(this.#right.label, "added"),
    )
    for (const [layout, button] of this.#layoutButtons) setPressed(button, layout === this.#layout)
    for (const [text, button] of this.#textButtons) setPressed(button, text === this.#text)
    const { removed, added } = countChanges(compared.diff.runs)
    this.#counts.textContent = `+${String(added)} −${String(removed)}`
    this.#counts.title = m.linesChangedTitle({ added, removed })
    this.#showNote(compared)
    this.#showStatus()
  }

  /**
   * Draws the rows of a chunk, unless they are drawn already.
   *
   * @param chunk - The chunk.
   */
  #write(chunk: Chunk): void {
    if (chunk.written) return
    chunk.written = true
    chunk.element.classList.remove(CLASS.unwrittenChunk)
    this.#observer?.unobserve(chunk.element)
    const { rows } = this.#rows
    for (let index = chunk.start; index < chunk.end; index++) {
      const row = rows[index]
      if (row) chunk.element.appendChild(this.#createRow(row))
    }
  }

  /**
   * Creates the element of a row.
   *
   * @param row - The row.
   * @returns The element.
   */
  #createRow(row: Row): HTMLElement {
    const element = createElement("div", CLASS.diffRow)
    if (row.kind === "skipped") {
      element.classList.add(CLASS.diffSkipped)
      element.appendChild(
        createButton({
          label: m.showUnchangedLines({ count: row.count }),
          action: "show-unchanged",
          icon: "expandAll",
          onClick: () => {
            this.#expand(row.key)
          },
        }),
      )
      return element
    }
    const words = row.kind === "same" ? undefined : this.#wordsOf(row.left, row.right)
    if (row.kind === "pair" || (row.kind === "same" && this.#layout === "split")) {
      const changed = row.kind === "pair"
      const removed = changed && row.left !== null ? "removed" : null
      const added = changed && row.right !== null ? "added" : null
      element.append(
        createNumber(row.left, removed),
        this.#createText(0, row.left, removed, words?.removed),
        createNumber(row.right, added),
        this.#createText(1, row.right, added, words?.added),
      )
      return element
    }
    if (row.kind === "same") {
      element.append(
        createNumber(row.left, null),
        createNumber(row.right, null),
        createElement("span", CLASS.diffSign),
        this.#createText(0, row.left, null),
      )
      return element
    }
    const isAdded = row.kind === "added"
    element.append(
      createNumber(isAdded ? null : row.left, row.kind),
      createNumber(isAdded ? row.right : null, row.kind),
      createElement("span", [CLASS.diffSign, ROW_CLASSES[row.kind]], isAdded ? "+" : "−"),
      isAdded
        ? this.#createText(1, row.right, "added", words?.added)
        : this.#createText(0, row.left, "removed", words?.removed),
    )
    return element
  }

  /**
   * Finds the changed words of a pair of lines.
   *
   * @param left - The line of the first file, or null if the pair has none.
   * @param right - The line of the second file, or null.
   * @returns The changed words, or undefined if the pair lacks a line.
   */
  #wordsOf(left: number | null, right: number | null): WordChanges | undefined {
    if (left === null || right === null) return undefined
    const key = `${String(left)}:${String(right)}`
    const known = this.#words.get(key)
    if (known) return known
    const { texts } = this.#comparedNow()
    const words = diffWords(texts[0][left] ?? "", texts[1][right] ?? "")
    this.#words.set(key, words)
    return words
  }

  /**
   * Creates the text of a line, with its colours and its changed words marked.
   *
   * @param side - 0 for the first file, 1 for the second.
   * @param line - The line, or null for the empty place beside a line of the other file.
   * @param change - Whether the line was removed or added, or null if it is the same in both.
   * @param marks - The changed words.
   * @returns The element.
   */
  #createText(
    side: 0 | 1,
    line: number | null,
    change: "removed" | "added" | null,
    marks: readonly Span[] = [],
  ): HTMLElement {
    const element = createElement("span", CLASS.diffText)
    if (line === null) {
      element.classList.add(CLASS.diffEmpty)
      return element
    }
    if (change) element.classList.add(ROW_CLASSES[change])
    const tokens = this.#comparedNow().lines[side][line] ?? []
    const indent = writeTokens(element, tokens, marks, this.#settings, this.#settings.hideLongValues)
    const hang = Math.min(columnsOf(indent), MAX_HANG)
    if (hang > 0) element.style.setProperty("--hang", `${String(hang)}ch`)
    return element
  }

  /**
   * Marks the first row of the change last gone to, and scrolls to it.
   *
   * @param scroll - Whether to scroll to it.
   */
  #markCurrent(scroll: boolean): void {
    for (const marked of this.#body.querySelectorAll(`.${CLASS.currentChange}`)) {
      marked.classList.remove(CLASS.currentChange)
    }
    const index = this.#rows.changes[this.#current]
    const chunk = index === undefined ? undefined : this.#chunks[Math.floor(index / CHUNK_ROWS)]
    if (index === undefined || !chunk) return
    this.#write(chunk)
    const row = chunk.element.children[index - chunk.start]
    row?.classList.add(CLASS.currentChange)
    if (scroll) row?.scrollIntoView({ block: "center" })
  }

  /** Shows which change was last gone to, or how many there are. */
  #showStatus(): void {
    const count = this.#rows.changes.length
    this.#position.textContent =
      count === 0
        ? m.noChanges()
        : this.#current < 0
          ? m.changeCount({ count })
          : m.changePosition({ current: this.#current + 1, count })
    this.#previous.disabled = count === 0
    this.#next.disabled = count === 0
  }

  /**
   * Says when the files are the same, or differ too much to compare line by line.
   *
   * @param compared - The lines compared now and how they differ.
   */
  #showNote(compared: Compared): void {
    const { diff } = compared
    const isSame = diff.runs.every((run) => run.kind === "same")
    let note: string | null = null
    if (isSame && this.#left.file.sourceText === this.#right.file.sourceText) note = m.filesIdentical()
    else if (isSame) note = this.#text === "formatted" ? m.filesSameContent() : m.filesDifferInLineEndings()
    else if (diff.truncated) note = m.diffTruncated()
    this.#note.textContent = note ?? ""
    this.#note.hidden = note === null
  }
}

/**
 * Creates a button of a switch.
 *
 * @param label - What it says.
 * @param title - Its tooltip.
 * @param action - What it does, for tests.
 * @param onClick - Called when it is clicked.
 * @returns The button.
 */
function createChoice(label: string, title: string, action: string, onClick: () => void): HTMLButtonElement {
  return createButton({ label, title, action, onClick })
}

/**
 * Groups buttons into a segmented control.
 *
 * @param label - What the control is called, for screen readers.
 * @param buttons - The buttons.
 * @returns The control.
 */
function createSegmented(label: string, buttons: readonly HTMLButtonElement[]): HTMLElement {
  const group = createElement("span", CLASS.segmented)
  group.setAttribute("role", "group")
  group.setAttribute("aria-label", label)
  group.append(...buttons)
  return group
}

/**
 * Creates the number of a line.
 *
 * @param line - The line, counted from 0, or null for none.
 * @param change - Whether the line was removed or added, or null if it is the same in both files.
 * @returns The element, which shows the line counted from 1.
 */
function createNumber(line: number | null, change: "removed" | "added" | null): HTMLElement {
  const number = createElement("span", CLASS.diffNumber, line === null ? "" : String(line + 1))
  if (change) number.classList.add(ROW_CLASSES[change])
  number.ariaHidden = "true"
  return number
}

/**
 * Creates the name of a file above the lines it has, with the sign of its changes.
 *
 * @param label - What the file's tab is called.
 * @param change - Whether its changed lines are removed or added ones.
 * @returns The element.
 */
function createSideLabel(label: string, change: "removed" | "added"): HTMLElement {
  const element = createElement("span")
  element.append(createElement("span", [CLASS.diffSign, ROW_CLASSES[change]], change === "added" ? "+" : "−"), label)
  element.title = label
  return element
}

/**
 * Turns one class name, several or none into a list.
 *
 * @param className - The class names.
 * @returns The list.
 */
function classList(className: string | readonly string[] | undefined): readonly string[] {
  if (className === undefined) return []
  return typeof className === "string" ? [className] : className
}

/**
 * Counts the spaces and tabs a line starts with.
 *
 * @param tokens - The tokens of the line.
 * @returns How many characters its indentation has.
 */
function indentLength(tokens: readonly Token[]): number {
  let length = 0
  for (const { text } of tokens) {
    const spaces = /^[ \t]*/.exec(text)?.[0].length ?? 0
    length += spaces
    if (spaces < text.length) break
  }
  return length
}

/**
 * Measures indentation in columns, with tabs going on to the next tab stop.
 *
 * @param indent - The spaces and tabs.
 * @returns How many columns they take.
 */
function columnsOf(indent: string): number {
  let columns = 0
  for (const character of indent) columns = character === "\t" ? columns + TAB_SIZE - (columns % TAB_SIZE) : columns + 1
  return columns
}

/**
 * Writes the tokens of a line with their colours. Changed words get a mark, and long values a
 * badge in place of their rest. The indentation goes into an element of its own, after which the
 * line doesn't wrap, so a long text goes on beside it rather than on the next row.
 *
 * @param parent - Where the tokens go.
 * @param tokens - The tokens of the line.
 * @param marks - The changed words, in order, as places in the line.
 * @param longValues - Which values are shortened.
 * @param hide - Whether shortened values show none of their start.
 * @returns The indentation that was written.
 */
function writeTokens(
  parent: HTMLElement,
  tokens: readonly Token[],
  marks: readonly Span[],
  longValues: LongValueSettings,
  hide: boolean,
): string {
  const indentEnd = indentLength(tokens)
  let indent: HTMLElement | null = null
  let offset = 0
  let next = 0
  for (const { kind, text } of tokens) {
    const className = TOKEN_CLASSES[kind]
    const shortened = shortenValue(text, longValues, hide)
    const shown = shortened?.shown ?? text
    for (let at = 0; at < shown.length;) {
      const position = offset + at
      while ((marks[next]?.[1] ?? Infinity) <= position) next++
      const mark = marks[next]
      const isMarked = mark !== undefined && mark[0] <= position
      const isIndent = position < indentEnd
      const until = Math.min(
        mark === undefined ? Infinity : isMarked ? mark[1] : mark[0],
        isIndent ? indentEnd : Infinity,
      )
      const end = Math.min(shown.length, until - offset)
      const part = shown.slice(at, end)
      const target = isIndent ? (indent ??= appendSpan(parent, "", CLASS.diffIndent)) : parent
      if (isMarked) appendSpan(target, part, [CLASS.diffWord, ...classList(className)])
      else if (className) appendSpan(target, part, className)
      else target.append(part)
      at = end
    }
    if (shortened) appendMoreBadge(parent, shortened, className)
    offset += text.length
  }
  return indent?.textContent ?? ""
}
