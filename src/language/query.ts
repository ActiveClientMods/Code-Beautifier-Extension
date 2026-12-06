/** How the text in the search box is matched. */
export interface SearchOptions {
  /** Whether upper and lower case must match. */
  readonly caseSensitive: boolean
  /** Whether a hit must not be part of a longer word. */
  readonly wholeWord: boolean
  /** Whether the text is a regular expression. */
  readonly regex: boolean
}

/** Searches ignore case and match text anywhere, as browsers do. */
export const DEFAULT_SEARCH_OPTIONS: SearchOptions = { caseSensitive: false, wholeWord: false, regex: false }

/** The start and end of a hit in a text, the end not included. */
export type Hit = readonly [start: number, end: number]

/**
 * A search: the text from the search box with its options, ready to find hits in lines.
 *
 * @remarks
 * Every option becomes part of one regular expression, so finding the lines with hits and
 * highlighting the hits in a line always agree. A hit never has length 0: a pattern like `a*`
 * only finds the places where it matches some text.
 */
export class TextQuery {
  readonly #pattern: RegExp

  /**
   * Creates a search.
   *
   * @param text - The text to find, or a regular expression with the `regex` option.
   * @param options - How the text is matched.
   * @throws SyntaxError if `text` is not a valid regular expression.
   */
  constructor(text: string, options: SearchOptions) {
    let source = options.regex ? text : text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
    if (options.wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`
    this.#pattern = new RegExp(source, options.caseSensitive ? "gu" : "giu")
  }

  /**
   * Tells whether a text has a hit.
   *
   * @param text - The text, such as one line of the view.
   * @returns Whether it has at least one hit.
   */
  test(text: string): boolean {
    return this.hits(text, 1).length > 0
  }

  /**
   * Finds the hits in a text.
   *
   * @param text - The text.
   * @param limit - The most hits to return.
   * @returns The hits, in order and not overlapping.
   */
  hits(text: string, limit = Infinity): Hit[] {
    const hits: Hit[] = []
    const pattern = this.#pattern
    pattern.lastIndex = 0
    while (hits.length < limit) {
      const match = pattern.exec(text)
      if (!match) break
      const end = match.index + match[0].length
      if (end > match.index) hits.push([match.index, end])
      else pattern.lastIndex = end + 1
    }
    return hits
  }
}
