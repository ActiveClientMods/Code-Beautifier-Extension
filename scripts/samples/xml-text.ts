/**
 * Writing XML text: escaping it, encoding it as ISO-8859-1, and indenting it by its tags.
 *
 * @packageDocumentation
 */

/**
 * Escapes text for element content.
 *
 * @param text - The text.
 * @returns The text with `&`, `<` and `>` escaped.
 */
export function escapeXml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

/**
 * Encodes text as ISO-8859-1. Characters outside it become character references.
 *
 * @param text - The text.
 * @returns The bytes.
 */
export function encodeLatin1(text: string): Uint8Array {
  let encoded = ""
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    encoded += code < 256 ? char : `&#${code};`
  }
  return Uint8Array.from(encoded, (char) => char.charCodeAt(0))
}

/**
 * Indents a list with one tag per item by how many elements are open.
 *
 * @param items - Opening tags, closing tags, elements on one line and comment lines.
 * @returns The lines, joined and ending with a line break.
 */
export function indentByTags(items: readonly string[]): string {
  const lines: string[] = []
  let depth = 0
  for (const item of items) {
    if (item.startsWith("</")) depth--
    lines.push("  ".repeat(depth) + item)
    const opens = item.startsWith("<") && !/^<[/?!]/.test(item) && !item.endsWith("/>") && !item.includes("</")
    if (opens) depth++
  }
  return lines.join("\n") + "\n"
}
