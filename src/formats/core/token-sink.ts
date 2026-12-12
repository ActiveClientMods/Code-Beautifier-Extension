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
  | "typeTag";

/**
 * How the line breaks in the text of a token continue.
 *
 * - `same`: on a new line, indented like the line the token is on
 * - `deeper`: on a new line, indented one level deeper
 * - `exact`: the break is part of the content, so the next line starts at the left margin
 */
export type BreakIndent = "same" | "deeper" | "exact";

/** Parts of a line that the view styles as a whole. */
export type LinePart = "closingTag";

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
  token(kind: TokenKind, text: string, breaks?: BreakIndent): void;

  /**
   * Starts a new line inside the line being written, such as for the next attribute of a long tag.
   *
   * @param indent - Whether the new line is indented like the line or one level deeper.
   */
  lineBreak(indent: "same" | "deeper"): void;

  /**
   * Writes tokens that the view styles as a whole.
   *
   * @param part - What they are.
   * @param write - Writes the tokens.
   */
  part(part: LinePart, write: () => void): void;
}

/** How a {@link TextSink} lays out what it is given. */
export interface TextSinkOptions {
  /** What the line, and every line after a `same` break, is indented by. */
  readonly indent?: string;
  /** What a `deeper` line is indented by in addition. */
  readonly step?: string;
  /** Whether {@link TokenSink.lineBreak} writes a space instead, so the line stays one line. */
  readonly oneLine?: boolean;
}

/**
 * Joins tokens into plain text, for the Copy buttons, line numbers and search.
 *
 * @remarks
 * Indentation is only written in front of text, so empty lines stay empty.
 */
export class TextSink implements TokenSink {
  readonly #parts: string[] = [];
  readonly #indent: string;
  readonly #step: string;
  readonly #oneLine: boolean;
  /** The indentation that goes in front of the next text. */
  #pending: string;

  /**
   * Creates an empty sink.
   *
   * @param options - The indentation, and whether breaks become spaces.
   */
  constructor({ indent = "", step = "", oneLine = false }: TextSinkOptions = {}) {
    this.#indent = indent;
    this.#step = step;
    this.#oneLine = oneLine;
    this.#pending = indent;
  }

  /**
   * Writes into a new sink and returns the text.
   *
   * @param write - Writes the tokens.
   * @param options - The indentation, and whether breaks become spaces.
   * @returns The text written.
   */
  static write(write: (sink: TextSink) => void, options?: TextSinkOptions): string {
    const sink = new TextSink(options);
    write(sink);
    return sink.text;
  }

  /**
   * Everything written so far.
   *
   * @returns The text.
   */
  get text(): string {
    return this.#parts.join("");
  }

  /**
   * Adds the text of a token, indenting the lines after its line breaks.
   *
   * @param _kind - Not used: plain text has no colours.
   * @param text - The text.
   * @param breaks - How the lines after a line break are indented.
   */
  token(_kind: TokenKind, text: string, breaks: BreakIndent = "same"): void {
    const lines = text.split("\n");
    lines.forEach((line, index) => {
      if (index > 0) this.#newLine(breaks);
      if (!line) return;
      this.#parts.push(this.#pending, line);
      this.#pending = "";
    });
  }

  /**
   * Starts a new, indented line, or writes a space in a one-line sink.
   *
   * @param indent - How the new line is indented.
   */
  lineBreak(indent: "same" | "deeper"): void {
    if (this.#oneLine) this.#parts.push(" ");
    else this.#newLine(indent);
  }

  /**
   * Writes the tokens of a part. Plain text has no parts.
   *
   * @param _part - Not used.
   * @param write - Writes the tokens.
   */
  part(_part: LinePart, write: () => void): void {
    write();
  }

  /**
   * Ends the line and sets the indentation of the next one.
   *
   * @param indent - How the next line is indented.
   */
  #newLine(indent: BreakIndent): void {
    this.#parts.push("\n");
    if (this.#oneLine || indent === "exact") this.#pending = "";
    else this.#pending = indent === "deeper" ? this.#indent + this.#step : this.#indent;
  }
}

/** A piece of text on one line, with its kind. */
export interface Token {
  /** What the text is, which gives it its colour, such as a key or a string. */
  readonly kind: TokenKind;
  /** The text. */
  readonly text: string;
}

/**
 * Lays out tokens in lines like {@link TextSink}, but keeps the kind of each token, so the
 * lines can be shown with their colours. Indentation becomes a `plain` token.
 */
export class LinesSink implements TokenSink {
  readonly #lines: Token[][] = [];
  readonly #step: string;
  #indent = "";
  #pending = "";
  #line: Token[] = [];

  /**
   * Creates an empty sink.
   *
   * @param step - The indentation per level.
   */
  constructor(step: string) {
    this.#step = step;
  }

  /**
   * The lines written so far.
   *
   * @returns The lines, each a list of tokens. An empty line has none.
   */
  get lines(): Token[][] {
    return this.#lines;
  }

  /**
   * Writes text that starts on a new line.
   *
   * @param depth - How many levels the text is indented by.
   * @param write - Writes the tokens.
   */
  write(depth: number, write: (sink: TokenSink) => void): void {
    this.#indent = this.#step.repeat(depth);
    this.#newLine("same");
    write(this);
  }

  /**
   * Adds the text of a token, starting a new line at each of its line breaks.
   *
   * @param kind - What the text is.
   * @param text - The text.
   * @param breaks - How the lines after a line break are indented.
   */
  token(kind: TokenKind, text: string, breaks: BreakIndent = "same"): void {
    text.split("\n").forEach((line, index) => {
      if (index > 0) this.#newLine(breaks);
      if (!line) return;
      if (this.#pending) this.#line.push({ kind: "plain", text: this.#pending });
      this.#line.push({ kind, text: line });
      this.#pending = "";
    });
  }

  /**
   * Starts a new, indented line.
   *
   * @param indent - How the new line is indented.
   */
  lineBreak(indent: "same" | "deeper"): void {
    this.#newLine(indent);
  }

  /**
   * Writes the tokens of a part. Lines have no parts.
   *
   * @param _part - Not used.
   * @param write - Writes the tokens.
   */
  part(_part: LinePart, write: () => void): void {
    write();
  }

  /**
   * Starts a new line and sets its indentation.
   *
   * @param indent - How the line is indented.
   */
  #newLine(indent: BreakIndent): void {
    this.#line = [];
    this.#lines.push(this.#line);
    if (indent === "exact") this.#pending = "";
    else this.#pending = indent === "deeper" ? this.#indent + this.#step : this.#indent;
  }
}
