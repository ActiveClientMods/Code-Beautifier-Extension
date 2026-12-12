const TEXT_ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

const VERBATIM_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  "]]>": "]]&gt;",
  "\r": "&#13;",
};

const ATTRIBUTE_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  '"': "&quot;",
  "\n": "&#10;",
  "\r": "&#13;",
  "\t": "&#9;",
};

/**
 * Escapes text content, so `&`, `<` and `>` are written as entity references.
 *
 * @param text - The text as parsed.
 * @returns The text as it is written in XML.
 */
export function escapeText(text: string): string {
  return replaceEach(text, /[&<>]/g, TEXT_ESCAPES);
}

/**
 * Escapes text whose characters must all be kept, such as content inside `xml:space="preserve"`.
 *
 * @remarks
 * `>` is only escaped where XML requires it (in `]]>`), so the text stays close to the file.
 * A carriage return in parsed text can only have come from the reference `&#13;`, because
 * the parser turns real line breaks into line feeds. So it is written as that reference again.
 *
 * @param text - The text as parsed.
 * @returns The text as it is written in XML.
 */
export function escapeVerbatimText(text: string): string {
  return replaceEach(text, /&|<|\]\]>|\r/g, VERBATIM_ESCAPES);
}

/**
 * Escapes an attribute value for use inside double quotes.
 *
 * @remarks
 * Tabs and line breaks are written as character references, because a parser would read
 * them as spaces otherwise.
 *
 * @param value - The value as parsed.
 * @returns The value as it is written between the quotes.
 */
export function escapeAttribute(value: string): string {
  return replaceEach(value, /[&<"\n\r\t]/g, ATTRIBUTE_ESCAPES);
}

/**
 * Replaces every match of a pattern by its entry in a table.
 *
 * @param text - The text.
 * @param pattern - A global pattern whose matches are keys of the table.
 * @param replacements - What each match is replaced by.
 * @returns The text with the replacements made.
 */
function replaceEach(text: string, pattern: RegExp, replacements: Readonly<Record<string, string>>): string {
  return text.replace(pattern, (match) => replacements[match] ?? match);
}
