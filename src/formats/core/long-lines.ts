/** A part of a text: a run of lines shown as they are, or one line too long to show. */
export interface TextPart {
  /** `text` for a run of lines, `long` for one long line. */
  readonly kind: "text" | "long";
  /** The text of the run with its line breaks, or the long line without its line break. */
  readonly text: string;
}

/** The carriage return of a Windows line break. */
const CARRIAGE_RETURN = 0x0d;

/**
 * Splits a text into runs of lines and the lines longer than a limit.
 *
 * @remarks
 * A long line is given without its line break, which starts the run after it, so joining the
 * texts of the parts in order gives the text back. The carriage return of a Windows line break
 * doesn't count towards the length of its line.
 *
 * @param text - The text.
 * @param limit - Lines with more characters than this are long.
 * @returns The parts in order. A run is never empty, and two runs never follow each other.
 */
export function splitLongLines(text: string, limit: number): TextPart[] {
  const parts: TextPart[] = [];
  let runStart = 0;
  for (let lineStart = 0; lineStart <= text.length;) {
    const newline = text.indexOf("\n", lineStart);
    const lineEnd = newline < 0 ? text.length : newline;
    const contentEnd = lineEnd > lineStart && text.charCodeAt(lineEnd - 1) === CARRIAGE_RETURN ? lineEnd - 1 : lineEnd;
    if (contentEnd - lineStart > limit) {
      if (lineStart > runStart) parts.push({ kind: "text", text: text.slice(runStart, lineStart) });
      parts.push({ kind: "long", text: text.slice(lineStart, contentEnd) });
      runStart = contentEnd;
    }
    lineStart = lineEnd + 1;
  }
  if (runStart < text.length) parts.push({ kind: "text", text: text.slice(runStart) });
  return parts;
}
