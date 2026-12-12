import { type CompareLayout, countChanges, layOutRows, type LineRow, type Row, type Rows } from "../../diff/rows";
import { diffWords, type Span, type WordChanges } from "../../diff/word-diff";
import type { OpenedFile } from "../../formats/core/language";
import { m } from "../../paraglide/messages";
import type { Settings } from "../../settings/settings";
import { CLASS } from "../../view/classes";
import type { Component } from "../../view/component";
import { createButton, createElement } from "../../view/dom";
import { expandLongValue } from "../../view/tree/long-values";
import type { CompareText } from "../state/workspace";
import { CompareToolbar } from "./compare-toolbar";
import { type Compared, compareFiles } from "./compared-lines";
import { createLineText, createNumber, createSideLabel, createSign, type LineChange } from "./diff-line";
import { ACTION } from "../../view/actions";
import { getLog } from "../../log/logging";
import { timed } from "../../log/timing";

/** The logger of comparisons. */
const log = getLog("workspace", "compare");

/** One of the two files of a comparison. */
export interface CompareSide {
  /** The file, as its language read it. */
  readonly file: OpenedFile<object>;
  /** What the file's tab is called. */
  readonly label: string;
}

/** What the user changed about a comparison. */
export interface ComparisonChange {
  /** The new layout, if it changed. */
  readonly layout?: CompareLayout;
  /** The new text to compare, if it changed. */
  readonly text?: CompareText;
  /** Whether the files swap sides. */
  readonly swap?: boolean;
}

/** What a {@link CompareView} shows and whom it tells about changes. */
export interface CompareViewOptions {
  /** The file shown on the left, or as removed lines. */
  readonly left: CompareSide;
  /** The file shown on the right, or as added lines. */
  readonly right: CompareSide;
  /** Whether the files are shown side by side or in one column, at the start. */
  readonly layout: CompareLayout;
  /** Whether the formatted text or the source text is compared, at the start. */
  readonly text: CompareText;
  /** The indentation of the formatted text and how long values are shortened. */
  readonly settings: Settings;
  /**
   * Called after the user changed the layout or the text, or asked to swap the files. The view
   * changes its layout and text itself. Swapping is left to the owner.
   */
  readonly onChange: (change: ComparisonChange) => void;
}

/** A run of rows drawn together. Rows far off screen are drawn once they come near it. */
interface Chunk {
  /** The element that holds the rows. */
  readonly element: HTMLElement;
  /** The first row, as an index into the rows. */
  readonly start: number;
  /** The row after the last one, as an index into the rows. */
  readonly end: number;
  /** Whether its rows are drawn yet. */
  written: boolean;
}

/** How many rows go into one chunk. */
const CHUNK_ROWS = 200;

/** How many rows are drawn at once. The others wait until they come near the screen. */
const EAGER_ROWS = 1000;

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
  readonly element = createElement("div", [CLASS.view, CLASS.compare]);
  readonly #lifetime = new AbortController();
  #isActive = true;
  #scroll = { left: 0, top: 0 };
  readonly #left: CompareSide;
  readonly #right: CompareSide;
  readonly #settings: Settings;
  readonly #onChange: (change: ComparisonChange) => void;
  #layout: CompareLayout;
  #text: CompareText;
  readonly #compared = new Map<CompareText, Compared>();
  #rows: Rows = { rows: [], changes: [] };
  #chunks: Chunk[] = [];
  readonly #chunkOf = new WeakMap<Element, Chunk>();
  /** The changed words of pairs of lines, by their line numbers, while the rows stay the same. */
  #words = new Map<string, WordChanges>();
  /** The change last gone to, as an index into the changes, or -1 for none. */
  #current = -1;
  /** Draws chunks of rows once they come near the screen, where the browser can tell. */
  readonly #observer: IntersectionObserver | null;
  readonly #toolbar: CompareToolbar;
  readonly #note = createElement("p", CLASS.compareNote);
  readonly #head = createElement("div", CLASS.compareHead);
  readonly #body = createElement("div", CLASS.compareRows);

  /**
   * Compares two files. Its owner puts its element into the page.
   *
   * @param options - The files, how they are shown, and whom to tell about changes.
   */
  constructor({ left, right, layout, text, settings, onChange }: CompareViewOptions) {
    this.#left = left;
    this.#right = right;
    this.#settings = settings;
    this.#onChange = onChange;
    this.#layout = layout;
    this.#text = text;
    this.#observer = this.#createObserver();
    this.#toolbar = new CompareToolbar(`${left.label} ↔ ${right.label}`, {
      step: (direction) => {
        this.step(direction);
      },
      setLayout: (choice) => {
        this.#setLayout(choice);
      },
      setText: (choice) => {
        this.#setText(choice);
      },
      swap: () => {
        onChange({ swap: true });
      },
    });
    this.element.append(this.#toolbar.element, this.#note, this.#head, this.#body);
    this.#body.addEventListener("click", (event) => {
      const badge = event.target instanceof Element ? event.target.closest(`.${CLASS.more}`) : null;
      if (badge) expandLongValue(badge);
    });
    document.addEventListener(
      "keydown",
      (event) => {
        if (!this.#isActive || event.key !== "F7" || event.ctrlKey || event.altKey || event.metaKey) return;
        event.preventDefault();
        this.step(event.shiftKey ? -1 : 1);
      },
      { signal: this.#lifetime.signal },
    );
    this.#render();
  }

  /**
   * Goes to the next or the previous change, from the last one to the first and back.
   *
   * @param direction - 1 for the next change, -1 for the previous one.
   */
  step(direction: 1 | -1): void {
    const count = this.#rows.changes.length;
    if (count === 0) return;
    const from = this.#current < 0 ? (direction > 0 ? -1 : 0) : this.#current;
    this.#current = (from + direction + count) % count;
    this.#markCurrent(true);
    this.#showStatus();
  }

  /** Brings the view to the front: shows it and scrolls back to where it was. */
  activate(): void {
    if (this.#isActive || this.#lifetime.signal.aborted) return;
    this.#isActive = true;
    this.element.hidden = false;
    scrollTo({ ...this.#scroll, behavior: "instant" });
  }

  /** Sends the view to the background: remembers where the page is scrolled and hides the view. */
  deactivate(): void {
    if (!this.#isActive) return;
    this.#isActive = false;
    this.#scroll = { left: scrollX, top: scrollY };
    this.element.hidden = true;
  }

  /** Closes the view: takes it out of the page and stops everything it listens to. */
  dispose(): void {
    this.deactivate();
    this.#lifetime.abort();
    this.#observer?.disconnect();
    this.element.remove();
  }

  /**
   * Creates the observer that draws chunks of rows once they come near the screen.
   *
   * @returns The observer, or null where the browser has none, so every row is drawn at once.
   */
  #createObserver(): IntersectionObserver | null {
    if (typeof IntersectionObserver !== "function") return null;
    return new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const chunk = this.#chunkOf.get(entry.target);
          if (entry.isIntersecting && chunk) this.#write(chunk);
        }
      },
      { rootMargin: "1000px 0px" },
    );
  }

  /**
   * Shows the files side by side or inline.
   *
   * @param layout - The layout.
   */
  #setLayout(layout: CompareLayout): void {
    if (layout === this.#layout) return;
    this.#layout = layout;
    this.#render();
    if (this.#current >= 0) this.#markCurrent(true);
    this.#onChange({ layout });
  }

  /**
   * Compares the formatted text of the files or their source text.
   *
   * @param text - The text.
   */
  #setText(text: CompareText): void {
    if (text === this.#text) return;
    this.#text = text;
    this.#current = -1;
    this.#render();
    scrollTo({ top: 0, left: 0, behavior: "instant" });
    this.#onChange({ text });
  }

  /**
   * Shows an unchanged run in full, in place of the row that hid it.
   *
   * @param key - The key of the run.
   */
  #expand(key: number): void {
    this.#comparedNow().expanded.add(key);
    this.#render();
    if (this.#current >= 0) this.#markCurrent(false);
  }

  /**
   * Returns the lines of both files in the text compared now, comparing them the first time.
   *
   * @returns The lines and how they differ.
   */
  #comparedNow(): Compared {
    const known = this.#compared.get(this.#text);
    if (known) return known;
    const compared = timed(
      log,
      "Compared the lines",
      () => compareFiles(this.#left.file, this.#right.file, this.#text, this.#settings.copyIndent),
      { text: this.#text },
    );
    this.#compared.set(this.#text, compared);
    return compared;
  }

  /** Draws the comparison again, and logs how long it took. */
  #render(): void {
    timed(
      log,
      "Drew the comparison",
      () => {
        this.#draw();
      },
      { layout: this.#layout, text: this.#text },
    );
  }

  /** Lays out the rows again and draws those near the start, with the toolbar and the note. */
  #draw(): void {
    const compared = this.#comparedNow();
    this.#rows = layOutRows(compared.diff.runs, this.#layout, compared.expanded);
    this.#words = new Map();
    const lineCount = Math.max(compared.lines[0].length, compared.lines[1].length, 1);
    this.element.style.setProperty("--number-width", `${String(String(lineCount).length)}ch`);
    this.element.dataset["layout"] = this.#layout;
    this.#body.replaceChildren(this.#createChunks());
    this.#head.replaceChildren(
      createSideLabel(this.#left.label, "removed"),
      createSideLabel(this.#right.label, "added"),
    );
    this.#toolbar.showChoices(this.#layout, this.#text);
    this.#toolbar.showCounts(countChanges(compared.diff.runs));
    this.#showNote(compared);
    this.#showStatus();
  }

  /**
   * Splits the rows into chunks, and draws those near the start.
   *
   * @returns The chunks.
   */
  #createChunks(): DocumentFragment {
    this.#observer?.disconnect();
    this.#chunks = [];
    const chunks = document.createDocumentFragment();
    const { rows } = this.#rows;
    for (let start = 0; start < rows.length; start += CHUNK_ROWS) {
      const end = Math.min(start + CHUNK_ROWS, rows.length);
      const chunk: Chunk = { element: createElement("div", CLASS.compareChunk), start, end, written: false };
      chunk.element.style.setProperty("--chunk-rows", String(end - start));
      this.#chunks.push(chunk);
      this.#chunkOf.set(chunk.element, chunk);
      if (start < EAGER_ROWS || !this.#observer) {
        this.#write(chunk);
      } else {
        chunk.element.classList.add(CLASS.unwrittenChunk);
        this.#observer.observe(chunk.element);
      }
      chunks.appendChild(chunk.element);
    }
    return chunks;
  }

  /**
   * Draws the rows of a chunk, unless they are drawn already.
   *
   * @param chunk - The chunk.
   */
  #write(chunk: Chunk): void {
    if (chunk.written) return;
    chunk.written = true;
    chunk.element.classList.remove(CLASS.unwrittenChunk);
    this.#observer?.unobserve(chunk.element);
    const { rows } = this.#rows;
    for (let index = chunk.start; index < chunk.end; index++) {
      const row = rows[index];
      if (row) chunk.element.appendChild(this.#createRow(row));
    }
  }

  /**
   * Creates the element of a row.
   *
   * @param row - The row.
   * @returns The element.
   */
  #createRow(row: Row): HTMLElement {
    if (row.kind === "skipped") return this.#createSkipped(row.count, row.key);
    const element = createElement("div", CLASS.diffRow);
    if (row.kind === "same" && this.#layout === "inline") {
      element.append(
        createNumber(row.left, null),
        createNumber(row.right, null),
        createElement("span", CLASS.diffSign),
        this.#createText(0, row.left, null),
      );
    } else if (row.kind === "same" || row.kind === "pair") {
      element.append(...this.#createSides(row.left, row.right, row.kind === "pair"));
    } else {
      element.append(...this.#createOneSide(row));
    }
    return element;
  }

  /**
   * Creates the row in place of an unchanged run, with a button that shows it in full.
   *
   * @param count - The number of its lines.
   * @param key - The key of the run.
   * @returns The element.
   */
  #createSkipped(count: number, key: number): HTMLElement {
    const element = createElement("div", [CLASS.diffRow, CLASS.diffSkipped]);
    element.appendChild(
      createButton({
        label: m.showUnchangedLines({ count }),
        action: ACTION.showUnchanged,
        icon: "expandAll",
        onClick: () => {
          this.#expand(key);
        },
      }),
    );
    return element;
  }

  /**
   * Creates both sides of a row side by side: a line of each file with its number.
   *
   * @param left - The line of the first file, or null if the row has none.
   * @param right - The line of the second file, or null.
   * @param changed - Whether the lines differ, which marks them and their changed words.
   * @returns The parts of the row.
   */
  #createSides(left: number | null, right: number | null, changed: boolean): HTMLElement[] {
    const words = changed ? this.#wordsOf(left, right) : undefined;
    const removed = changed && left !== null ? "removed" : null;
    const added = changed && right !== null ? "added" : null;
    return [
      createNumber(left, removed),
      this.#createText(0, left, removed, words?.removed),
      createNumber(right, added),
      this.#createText(1, right, added, words?.added),
    ];
  }

  /**
   * Creates an inline row of a removed or added line, with the numbers of both files, its sign
   * and its changed words.
   *
   * @param row - The row.
   * @returns The parts of the row.
   */
  #createOneSide(row: Extract<LineRow, { readonly kind: LineChange }>): HTMLElement[] {
    const words = this.#wordsOf(row.left, row.right);
    if (row.kind === "added") {
      return [
        createNumber(null, "added"),
        createNumber(row.right, "added"),
        createSign("added"),
        this.#createText(1, row.right, "added", words?.added),
      ];
    }
    return [
      createNumber(row.left, "removed"),
      createNumber(null, "removed"),
      createSign("removed"),
      this.#createText(0, row.left, "removed", words?.removed),
    ];
  }

  /**
   * Finds the changed words of a pair of lines.
   *
   * @param left - The line of the first file, or null if the pair has none.
   * @param right - The line of the second file, or null.
   * @returns The changed words, or undefined if the pair lacks a line.
   */
  #wordsOf(left: number | null, right: number | null): WordChanges | undefined {
    if (left === null || right === null) return undefined;
    const key = `${String(left)}:${String(right)}`;
    const known = this.#words.get(key);
    if (known) return known;
    const { texts } = this.#comparedNow();
    const words = diffWords(texts[0][left] ?? "", texts[1][right] ?? "");
    this.#words.set(key, words);
    return words;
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
  #createText(side: 0 | 1, line: number | null, change: LineChange | null, marks: readonly Span[] = []): HTMLElement {
    const tokens = line === null ? null : (this.#comparedNow().lines[side][line] ?? []);
    return createLineText(tokens, change, marks, this.#settings);
  }

  /**
   * Marks the first row of the change last gone to, and scrolls to it.
   *
   * @param scroll - Whether to scroll to it.
   */
  #markCurrent(scroll: boolean): void {
    for (const marked of this.#body.querySelectorAll(`.${CLASS.currentChange}`)) {
      marked.classList.remove(CLASS.currentChange);
    }
    const index = this.#rows.changes[this.#current];
    const chunk = index === undefined ? undefined : this.#chunks[Math.floor(index / CHUNK_ROWS)];
    if (index === undefined || !chunk) return;
    this.#write(chunk);
    const row = chunk.element.children[index - chunk.start];
    row?.classList.add(CLASS.currentChange);
    if (scroll) row?.scrollIntoView({ block: "center" });
  }

  /** Shows which change was last gone to, or how many there are. */
  #showStatus(): void {
    this.#toolbar.showPosition(this.#current, this.#rows.changes.length);
  }

  /**
   * Says when the files are the same, or differ too much to compare line by line.
   *
   * @param compared - The lines compared now and how they differ.
   */
  #showNote(compared: Compared): void {
    const { diff } = compared;
    const isSame = diff.runs.every((run) => run.kind === "same");
    let note: string | null = null;
    if (isSame && this.#left.file.sourceText === this.#right.file.sourceText) note = m.filesIdentical();
    else if (isSame) note = this.#text === "formatted" ? m.filesSameContent() : m.filesDifferInLineEndings();
    else if (diff.truncated) note = m.diffTruncated();
    this.#note.textContent = note ?? "";
    this.#note.hidden = note === null;
  }
}
