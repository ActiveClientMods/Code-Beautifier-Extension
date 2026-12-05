const TEXT_ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" }

const VERBATIM_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  "]]>": "]]&gt;",
  "\r": "&#13;",
}

const ATTRIBUTE_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  '"': "&quot;",
  "\n": "&#10;",
  "\r": "&#13;",
  "\t": "&#9;",
}

/** Escapes text content, so `&`, `<` and `>` are written as entity references. */
export function escapeText(text: string): string {
  return replaceEach(text, /[&<>]/g, TEXT_ESCAPES)
}

/**
 * Escapes text whose characters must all be kept, such as content inside `xml:space="preserve"`.
 *
 * @remarks
 * `>` is only escaped where XML requires it (in `]]>`), so the text stays close to the file.
 * A carriage return in parsed text can only have come from the reference `&#13;`, because
 * the parser turns real line breaks into line feeds. So it is written as that reference again.
 */
export function escapeVerbatimText(text: string): string {
  return replaceEach(text, /&|<|\]\]>|\r/g, VERBATIM_ESCAPES)
}

/**
 * Escapes an attribute value for use inside double quotes.
 *
 * @remarks
 * Tabs and line breaks are written as character references, because a parser would read
 * them as spaces otherwise.
 */
export function escapeAttribute(value: string): string {
  return replaceEach(value, /[&<"\n\r\t]/g, ATTRIBUTE_ESCAPES)
}

/** Returns the markup of a processing instruction, for example `<?xml-stylesheet href="a.css"?>`. */
export function processingInstructionMarkup(instruction: ProcessingInstruction): string {
  const data = instruction.data ? ` ${instruction.data}` : ""
  return `<?${instruction.target}${data}?>`
}

/**
 * Returns the markup of a document type declaration.
 *
 * @remarks
 * The parser does not keep the internal subset (the part in square brackets), so it is not included.
 */
export function doctypeMarkup(doctype: DocumentType): string {
  const publicId = doctype.publicId ? ` PUBLIC "${doctype.publicId}"` : ""
  const systemKeyword = !doctype.publicId && doctype.systemId ? " SYSTEM" : ""
  const systemId = doctype.systemId ? ` "${doctype.systemId}"` : ""
  return `<!DOCTYPE ${doctype.name}${publicId}${systemKeyword}${systemId}>`
}

/** Returns the markup of a CDATA section with the given content. */
export function cdataMarkup(text: string): string {
  return `<![CDATA[${text}]]>`
}

/** Returns the markup of a comment with the given content. */
export function commentMarkup(text: string): string {
  return `<!--${text}-->`
}

function replaceEach(text: string, pattern: RegExp, replacements: Readonly<Record<string, string>>): string {
  return text.replace(pattern, (match) => replacements[match] ?? match)
}
