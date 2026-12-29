import type { OpenedFile, ParseError } from "../../formats/core/language";
import { m } from "../../paraglide/messages";
import { CLASS } from "../classes";
import { createButton, createElement } from "../dom";
import { createIcon } from "../icons";
import { ACTION } from "../actions";

/**
 * Creates the banner that explains why a file could not be read completely.
 *
 * @param file - The file. When its text is known, the broken line is shown with a caret under the error.
 * @param error - Where and why reading stopped or failed.
 * @param onJump - Jumps to where reading stopped. Without it, the banner has no button for that.
 * @returns The banner.
 */
export function createErrorBanner(
  file: OpenedFile<object>,
  error: ParseError,
  onJump: (() => void) | null,
): HTMLElement {
  const banner = createElement("div", CLASS.errorBanner);
  banner.setAttribute("role", "alert");

  const title = createElement("div", CLASS.errorTitle);
  title.append(createIcon("alert"), createElement("strong", undefined, file.errorTitle));

  // Firefox says nothing about a broken response, which is not read a second time
  const reason = error.message || m.errorWithoutReason();
  const message = error.position
    ? m.errorAt({ line: error.position.line, column: error.position.column, message: reason })
    : reason;
  banner.append(title, createElement("p", CLASS.errorMessage, message));

  const excerpt = brokenLineExcerpt(error, file.isSourceRebuilt ? null : file.sourceText);
  if (excerpt) banner.appendChild(createElement("pre", CLASS.errorExcerpt, excerpt));

  banner.appendChild(createElement("p", CLASS.errorNote, errorNote(file)));
  if (onJump && file.nodes.length > 0) {
    banner.appendChild(
      createButton({
        label: m.jumpToError(),
        action: ACTION.jumpToError,
        variant: "outline",
        onClick: onJump,
      }),
    );
  }
  return banner;
}

/**
 * Says how much of the file is shown below the banner.
 *
 * @param file - The file.
 * @returns The note.
 */
function errorNote(file: OpenedFile<object>): string {
  if (file.nodes.length === 0) {
    return file.isSourceRebuilt ? m.nothingRead() : m.nothingReadSourceHasAll();
  }
  if (file.stopsAtError) return m.readingStops();
  return m.everythingShown();
}

/**
 * Returns the broken line with its number and a caret under the column.
 *
 * @param error - Where reading stopped.
 * @param rawText - The text of the file, if it is known.
 * @returns The excerpt, or null if the text or the position is not known.
 */
function brokenLineExcerpt({ position }: ParseError, rawText: string | null): string | null {
  if (!position || rawText === null) return null;
  const line = rawText.split(/\r\n?|\n/)[position.line - 1];
  if (line === undefined) return null;
  const number = String(position.line);
  const gutter = " ".repeat(number.length);
  const caret = " ".repeat(Math.max(0, position.column - 1)) + "^";
  return `${number} | ${line}\n${gutter} | ${caret}`;
}
