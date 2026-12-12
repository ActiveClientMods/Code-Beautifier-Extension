import { escapeAttribute } from "./escape";
import { isCData, isTextOrCData, visibleChildren } from "./nodes";
import { preservesWhitespace } from "./whitespace";

/** An element without children, drawn as `<a/>`. */
export interface EmptyLayout {
  /** Tells this layout apart from the others: the element has no children. */
  readonly kind: "empty";
}

/** An element with short text only, drawn on one line as `<a>text</a>`. */
export interface InlineLayout {
  /** Tells this layout apart from the others: the element and its text go on one line. */
  readonly kind: "inline";
  /** The text between the tags. It is trimmed unless whitespace is preserved. */
  readonly text: string;
  /** Whether the text is a CDATA section. */
  readonly isCData: boolean;
  /** Whether the text is inside `xml:space="preserve"` and must be kept exactly. */
  readonly isVerbatim: boolean;
}

/** An element whose children are drawn on their own, indented lines. */
export interface BlockLayout {
  /** Tells this layout apart from the others: the children go on lines of their own. */
  readonly kind: "block";
  /** The children that are shown, without whitespace-only text. */
  readonly children: readonly Node[];
}

/** An element inside `xml:space="preserve"`, drawn exactly as it is in the file. */
export interface VerbatimLayout {
  /** Tells this layout apart from the others: the element is drawn as it is in the file. */
  readonly kind: "verbatim";
}

/** How an element is drawn in the view and written by the Copy buttons. */
export type Layout = EmptyLayout | InlineLayout | BlockLayout | VerbatimLayout;

/** The limits a {@link LayoutPolicy} works with. */
export interface LayoutOptions {
  /** Text up to this many characters stays on one line with its tags. */
  readonly inlineTextMaxLength: number;
  /** Opening tags longer than this many characters put each attribute on a line of its own. */
  readonly openingTagMaxLength: number;
}

/**
 * Decides how elements are laid out.
 *
 * @remarks
 * The view and the Copy buttons use the same policy, so what is copied looks like what is shown.
 */
export class LayoutPolicy {
  readonly #options: LayoutOptions;

  /**
   * Creates a policy.
   *
   * @param options - The limits for text and opening tags.
   */
  constructor(options: LayoutOptions) {
    this.#options = options;
  }

  /**
   * Works out how an element is drawn.
   *
   * @param element - The element.
   * @returns Its layout.
   */
  layoutOf(element: Element): Layout {
    const first = element.firstChild;
    if (!first) return { kind: "empty" };

    if (preservesWhitespace(element)) {
      if (!first.nextSibling && isTextOrCData(first) && this.#fitsOnOneLine(first.data)) {
        return { kind: "inline", text: first.data, isCData: isCData(first), isVerbatim: true };
      }
      return { kind: "verbatim" };
    }

    const children = visibleChildren(element);
    if (children.length === 0) return { kind: "inline", text: "", isCData: false, isVerbatim: false };

    const [only] = children;
    if (children.length === 1 && only && isTextOrCData(only)) {
      const { data } = only;
      const cdata = isCData(only);
      const text = cdata ? data : data.trim();
      if (this.#fitsOnOneLine(text)) return { kind: "inline", text, isCData: cdata, isVerbatim: false };
    }
    return { kind: "block", children };
  }

  /**
   * Returns whether each attribute of an element goes on a line of its own, because its
   * opening tag is too long for one line. An element with fewer than two attributes always
   * stays on one line.
   *
   * @param element - The element.
   * @returns Whether its attributes are wrapped.
   */
  wrapsAttributes(element: Element): boolean {
    const attributes = Array.from(element.attributes);
    if (attributes.length < 2) return false;
    const quotesSpaceAndEquals = 4;
    const attributesLength = attributes.reduce(
      (sum, { name, value }) => sum + name.length + escapeAttribute(value).length + quotesSpaceAndEquals,
      0,
    );
    return "<".length + element.nodeName.length + attributesLength > this.#options.openingTagMaxLength;
  }

  /**
   * Returns whether text is short enough and has no line break, so it can stay between its tags.
   *
   * @param text - The text.
   * @returns Whether it fits on one line.
   */
  #fitsOnOneLine(text: string): boolean {
    return !/[\r\n]/.test(text) && text.length <= this.#options.inlineTextMaxLength;
  }
}
