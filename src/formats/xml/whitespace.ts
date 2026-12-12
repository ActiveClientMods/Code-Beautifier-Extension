import { isElement, XML_NAMESPACE } from "./nodes";

/**
 * Returns whether the whitespace inside an element is content that must be kept.
 *
 * @remarks
 * `xml:space="preserve"` applies to the element that has it and to everything inside,
 * until an inner element switches it off again with `xml:space="default"`.
 *
 * @param element - The element.
 * @returns Whether its whitespace is kept.
 */
export function preservesWhitespace(element: Element): boolean {
  let current: Node | null = element;
  while (current && isElement(current)) {
    const space = current.getAttributeNS(XML_NAMESPACE, "space");
    if (space === "preserve") return true;
    if (space === "default") return false;
    current = current.parentNode;
  }
  return false;
}

/**
 * Splits text into lines and removes the indentation that all of them share.
 *
 * @remarks
 * Text that starts on the same line as its opening tag has no indentation of its own on
 * the first line, so that line is not used to work out the shared indentation.
 *
 * @param text - The text.
 * @returns Its lines without the shared indentation.
 */
export function dedentLines(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const firstLineFollowsTag = !/^[ \t]*\n/.test(normalized);
  const indents = lines
    .filter((line, i) => (i > 0 || !firstLineFollowsTag) && /\S/.test(line))
    .map((line) => line.length - line.trimStart().length);
  const sharedIndent = indents.length ? Math.min(...indents) : 0;
  return lines.map((line, i) => (i === 0 && firstLineFollowsTag ? line : line.slice(sharedIndent)));
}

/**
 * Returns the lines of a text node as they are shown and copied: dedented, without
 * trailing spaces and without empty lines at the start or end.
 *
 * @param text - The text of a text node.
 * @returns The lines, or an empty array if the text is only whitespace.
 */
export function displayLines(text: string): string[] {
  const lines = dedentLines(text).map((line) => line.trimEnd());
  const first = lines.findIndex(Boolean);
  if (first < 0) return [];
  const last = lines.findLastIndex(Boolean);
  const visible = lines.slice(first, last + 1);
  visible[0] = visible[0]?.trimStart() ?? "";
  return visible;
}
