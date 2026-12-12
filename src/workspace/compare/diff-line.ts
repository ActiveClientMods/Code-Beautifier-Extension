/**
 * The parts of a row of a comparison: the number of a line, its text with its colours and its
 * changed words, and the name of a file over its lines.
 *
 * @packageDocumentation
 */
import type { Span } from "../../diff/word-diff";
import type { Token } from "../../formats/core/token-sink";
import type { Settings } from "../../settings/settings";
import { CLASS } from "../../view/classes";
import { appendSpan, createElement } from "../../view/dom";
import { TOKEN_CLASSES } from "../../view/tree/dom-token-sink";
import { appendMoreBadge, type LongValueSettings, shortenValue } from "../../view/tree/long-values";

/** How a line differs from the other file: it was removed from the first or added in the second. */
export type LineChange = "removed" | "added";

/** How the rows of each kind are marked. */
const ROW_CLASSES = { removed: CLASS.diffRemoved, added: CLASS.diffAdded } as const;

/** How many columns a tab takes, as `tab-size` in base.css. */
const TAB_SIZE = 4;

/** How far wrapped parts of a line go in at most, in columns, so a deep line keeps room for its text. */
const MAX_HANG = 40;

/**
 * Creates the number of a line.
 *
 * @param line - The line, counted from 0, or null for none.
 * @param change - Whether the line was removed or added, or null if it is the same in both files.
 * @returns The element, which shows the line counted from 1.
 */
export function createNumber(line: number | null, change: LineChange | null): HTMLElement {
  const number = createElement("span", CLASS.diffNumber, line === null ? "" : String(line + 1));
  if (change) number.classList.add(ROW_CLASSES[change]);
  number.ariaHidden = "true";
  return number;
}

/**
 * Creates the sign of a removed or added line.
 *
 * @param change - Whether the line was removed or added.
 * @returns The element.
 */
export function createSign(change: LineChange): HTMLElement {
  return createElement("span", [CLASS.diffSign, ROW_CLASSES[change]], change === "added" ? "+" : "−");
}

/**
 * Creates the name of a file above the lines it has, with the sign of its changes.
 *
 * @param label - What the file's tab is called.
 * @param change - Whether its changed lines are removed or added ones.
 * @returns The element.
 */
export function createSideLabel(label: string, change: LineChange): HTMLElement {
  const element = createElement("span");
  element.append(createSign(change), label);
  element.title = label;
  return element;
}

/**
 * Creates the text of a line, with its colours and its changed words marked. Wrapped parts of
 * the line go in as far as its indentation.
 *
 * @param tokens - The tokens of the line, or null for the empty place beside a line of the other file.
 * @param change - Whether the line was removed or added, or null if it is the same in both.
 * @param marks - The changed words.
 * @param settings - Which values are shortened, and whether they show none of their start.
 * @returns The element.
 */
export function createLineText(
  tokens: readonly Token[] | null,
  change: LineChange | null,
  marks: readonly Span[],
  settings: LongValueSettings & Pick<Settings, "hideLongValues">,
): HTMLElement {
  const element = createElement("span", CLASS.diffText);
  if (tokens === null) {
    element.classList.add(CLASS.diffEmpty);
    return element;
  }
  if (change) element.classList.add(ROW_CLASSES[change]);
  const indent = writeTokens(element, tokens, marks, settings, settings.hideLongValues);
  const hang = Math.min(columnsOf(indent), MAX_HANG);
  if (hang > 0) element.style.setProperty("--hang", `${String(hang)}ch`);
  return element;
}

/**
 * Turns one class name, several or none into a list.
 *
 * @param className - The class names.
 * @returns The list.
 */
function classList(className: string | readonly string[] | undefined): readonly string[] {
  if (className === undefined) return [];
  return typeof className === "string" ? [className] : className;
}

/**
 * Counts the spaces and tabs a line starts with.
 *
 * @param tokens - The tokens of the line.
 * @returns How many characters its indentation has.
 */
function indentLength(tokens: readonly Token[]): number {
  let length = 0;
  for (const { text } of tokens) {
    const spaces = /^[ \t]*/.exec(text)?.[0].length ?? 0;
    length += spaces;
    if (spaces < text.length) break;
  }
  return length;
}

/**
 * Measures indentation in columns, with tabs going on to the next tab stop.
 *
 * @param indent - The spaces and tabs.
 * @returns How many columns they take.
 */
function columnsOf(indent: string): number {
  let columns = 0;
  for (const character of indent)
    columns = character === "\t" ? columns + TAB_SIZE - (columns % TAB_SIZE) : columns + 1;
  return columns;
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
  const indentEnd = indentLength(tokens);
  let indent: HTMLElement | null = null;
  let offset = 0;
  let next = 0;
  for (const { kind, text } of tokens) {
    const className = TOKEN_CLASSES[kind];
    const shortened = shortenValue(text, longValues, hide);
    const shown = shortened?.shown ?? text;
    for (let at = 0; at < shown.length;) {
      const position = offset + at;
      while ((marks[next]?.[1] ?? Infinity) <= position) next++;
      const mark = marks[next];
      const isMarked = mark !== undefined && mark[0] <= position;
      const isIndent = position < indentEnd;
      const until = Math.min(
        mark === undefined ? Infinity : isMarked ? mark[1] : mark[0],
        isIndent ? indentEnd : Infinity,
      );
      const end = Math.min(shown.length, until - offset);
      const part = shown.slice(at, end);
      const target = isIndent ? (indent ??= appendSpan(parent, "", CLASS.diffIndent)) : parent;
      if (isMarked) appendSpan(target, part, [CLASS.diffWord, ...classList(className)]);
      else if (className) appendSpan(target, part, className);
      else target.append(part);
      at = end;
    }
    if (shortened) appendMoreBadge(parent, shortened, className);
    offset += text.length;
  }
  return indent?.textContent ?? "";
}
