/**
 * The kinds of text a language writes. The view gives each kind its own colour, Copy ignores them.
 *
 * @remarks
 * Kinds are shared by all languages. A language that needs a new one adds it here, with a
 * class in `TOKEN_CLASSES` of the view's sink and a colour in `tree.css`.
 */
export type TokenKind =
  | "plain"
  | "punctuation"
  | "tagName"
  | "prefix"
  | "attribute"
  | "namespaceDeclaration"
  | "value"
  | "text"
  | "entity"
  | "cdata"
  | "comment"
  | "processingInstruction"
  | "key"
  | "number"
  | "keyword"
  | "anchor"
  | "typeTag"

/**
 * How the line breaks in the text of a token continue.
 *
 * - `same`: on a new line, indented like the line the token is on
 * - `deeper`: on a new line, indented one level deeper
 * - `exact`: the break is part of the content, so the next line starts at the left margin
 */
export type BreakIndent = "same" | "deeper" | "exact"

/** Parts of a line that the view styles as a whole. */
export type LinePart = "closingTag"

/**
 * Where a language writes its lines, token by token.
 *
 * @remarks
 * Languages only say what a line consists of. The sink decides what becomes of it: the view's
 * sink draws highlighted elements, {@link TextSink} joins the tokens into the text that Copy
 * gives. So what is copied always looks like what is shown.
 */
export interface TokenSink {
  /**
   * Writes a piece of text.
   *
   * @param kind - What the text is.
   * @param text - The text, escaped as the language needs it. It may contain line breaks.
   * @param breaks - How the lines after a line break are indented. The default is `same`.
   */
  token(kind: TokenKind, text: string, breaks?: BreakIndent): void

  /**
   * Starts a new line inside the line being written, such as for the next attribute of a long tag.
   *
   * @param indent - Whether the new line is indented like the line or one level deeper.
   */
  lineBreak(indent: "same" | "deeper"): void

  /**
   * Writes tokens that the view styles as a whole.
   *
   * @param part - What they are.
   * @param write - Writes the tokens.
   */
  part(part: LinePart, write: () => void): void
}

/** How a {@link TextSink} lays out what it is given. */
export interface TextSinkOptions {
  /** What the line, and every line after a `same` break, is indented by. */
  readonly indent?: string
  /** What a `deeper` line is indented by in addition. */
  readonly step?: string
  /** Whether {@link TokenSink.lineBreak} writes a space instead, so the line stays one line. */
  readonly oneLine?: boolean
}

/**
 * Joins tokens into plain text, for the Copy buttons, line numbers and search.
 *
 * @remarks
 * Indentation is only written in front of text, so empty lines stay empty.
 */
export class TextSink implements TokenSink {
  readonly #parts: string[] = []
  readonly #indent: string
  readonly #step: string
  readonly #oneLine: boolean
  /** The indentation that goes in front of the next text. */
  #pending: string

  /**
   * Creates an empty sink.
   *
   * @param options - The indentation, and whether breaks become spaces.
   */
  constructor({ indent = "", step = "", oneLine = false }: TextSinkOptions = {}) {
    this.#indent = indent
    this.#step = step
    this.#oneLine = oneLine
    this.#pending = indent
  }

  /**
   * Writes into a new sink and returns the text.
   *
   * @param write - Writes the tokens.
   * @param options - The indentation, and whether breaks become spaces.
   * @returns The text written.
   */
  static write(write: (sink: TextSink) => void, options?: TextSinkOptions): string {
    const sink = new TextSink(options)
    write(sink)
    return sink.text
  }

  /**
   * Everything written so far.
   *
   * @returns The text.
   */
  get text(): string {
    return this.#parts.join("")
  }

  /**
   * Adds the text of a token, indenting the lines after its line breaks.
   *
   * @param _kind - Not used: plain text has no colours.
   * @param text - The text.
   * @param breaks - How the lines after a line break are indented.
   */
  token(_kind: TokenKind, text: string, breaks: BreakIndent = "same"): void {
    const lines = text.split("\n")
    lines.forEach((line, index) => {
      if (index > 0) this.#newLine(breaks)
      if (!line) return
      this.#parts.push(this.#pending, line)
      this.#pending = ""
    })
  }

  /**
   * Starts a new, indented line, or writes a space in a one-line sink.
   *
   * @param indent - How the new line is indented.
   */
  lineBreak(indent: "same" | "deeper"): void {
    if (this.#oneLine) this.#parts.push(" ")
    else this.#newLine(indent)
  }

  /**
   * Writes the tokens of a part. Plain text has no parts.
   *
   * @param _part - Not used.
   * @param write - Writes the tokens.
   */
  part(_part: LinePart, write: () => void): void {
    write()
  }

  /**
   * Ends the line and sets the indentation of the next one.
   *
   * @param indent - How the next line is indented.
   */
  #newLine(indent: BreakIndent): void {
    this.#parts.push("\n")
    if (this.#oneLine || indent === "exact") this.#pending = ""
    else this.#pending = indent === "deeper" ? this.#indent + this.#step : this.#indent
  }
}
