import { INLINE_TEXT_MAX_LENGTH, OPENING_TAG_MAX_LENGTH } from "../settings"
import { escapeAttribute } from "./markup"
import { isCData, isTextOrCData, visibleChildren } from "./nodes"
import { preservesWhitespace } from "./whitespace"

/** An element without children, drawn as `<a/>`. */
export interface EmptyLayout {
  kind: "empty"
}

/** An element with short text only, drawn on one line as `<a>text</a>`. */
export interface InlineLayout {
  kind: "inline"
  /** The text between the tags. It is trimmed unless whitespace is preserved. */
  text: string
  /** Whether the text is a CDATA section. */
  isCData: boolean
  /** Whether the text is inside `xml:space="preserve"` and must be kept exactly. */
  isVerbatim: boolean
}

/** An element whose children are drawn on their own, indented lines. */
export interface BlockLayout {
  kind: "block"
  /** The children that are shown, without whitespace-only text. */
  children: Node[]
}

/** An element inside `xml:space="preserve"`, drawn exactly as it is in the file. */
export interface VerbatimLayout {
  kind: "verbatim"
}

/** How an element is drawn in the view and written by the Copy buttons. */
export type Layout = EmptyLayout | InlineLayout | BlockLayout | VerbatimLayout

/** Works out how an element is drawn. */
export function layoutOf(element: Element): Layout {
  const first = element.firstChild
  if (!first) return { kind: "empty" }

  if (preservesWhitespace(element)) {
    if (!first.nextSibling && isTextOrCData(first) && fitsOnOneLine(first.data)) {
      return { kind: "inline", text: first.data, isCData: isCData(first), isVerbatim: true }
    }
    return { kind: "verbatim" }
  }

  const children = visibleChildren(element)
  if (children.length === 0) return { kind: "inline", text: "", isCData: false, isVerbatim: false }

  const [only] = children
  if (children.length === 1 && only && isTextOrCData(only)) {
    const { data } = only
    const cdata = isCData(only)
    const text = cdata ? data : data.trim()
    if (fitsOnOneLine(text)) return { kind: "inline", text, isCData: cdata, isVerbatim: false }
  }
  return { kind: "block", children }
}

/**
 * Returns whether the opening tag of an element is too long for one line, so each
 * attribute goes on a line of its own. An element with fewer than two attributes
 * always stays on one line.
 */
export function hasLongOpeningTag(element: Element): boolean {
  const attributes = Array.from(element.attributes)
  if (attributes.length < 2) return false
  const quotesSpaceAndEquals = 4
  const attributesLength = attributes.reduce(
    (sum, { name, value }) => sum + name.length + escapeAttribute(value).length + quotesSpaceAndEquals,
    0,
  )
  return "<".length + element.nodeName.length + attributesLength > OPENING_TAG_MAX_LENGTH
}

function fitsOnOneLine(text: string): boolean {
  return !/[\r\n]/.test(text) && text.length <= INLINE_TEXT_MAX_LENGTH
}
