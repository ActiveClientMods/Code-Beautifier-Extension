import { m } from "../../paraglide/messages";
import { getLocale } from "../../paraglide/runtime";
import type { Attachment, Checks, PathStep, PathSyntax, Shape, Syntax } from "../core/syntax";
import type { TokenKind, TokenSink } from "../core/token-sink";
import type { Layout, LayoutPolicy } from "./layout";
import { Invoice } from "./invoice/invoice";
import { checkSums } from "./invoice/sums";
import { isElement, isText } from "./nodes";
import { XmlWriter } from "./xml-writer";
import { canReadPath, findByPath, xpathOf, xpathStep } from "./xpath";
import { evaluateXPath } from "./xpath-query";

const LINE: Shape<Node> = { kind: "line" };
const LEAF: Shape<Node> = { kind: "leaf" };
const VERBATIM_REASON = 'xml:space="preserve": whitespace inside is shown exactly as in the file';

/** Text made of base64 characters only. */
const BASE64 = /^[A-Za-z0-9+/=\s]+$/;
/** The number of a business term of e-invoices, such as `BT-131` or `BG-25`. */
const TERM_ID = /^\s*B[TG]-\d+\s*$/i;

/**
 * How XML is outlined and written: elements are entries, everything else is a line.
 *
 * @remarks
 * The {@link LayoutPolicy} decides which elements fit on one line. Its answer is kept for
 * each element, because the view, Copy, line numbers and search all ask.
 */
export class XmlSyntax implements Syntax<Node> {
  readonly entryKind = "element";
  readonly paths: PathSyntax<Node>;
  readonly #policy: LayoutPolicy;
  readonly #topLevel: ReadonlySet<Node>;
  /** The e-invoice in the file, or null if it is something else. */
  readonly #invoice: Invoice | null;
  readonly #layouts = new WeakMap<Element, Layout>();

  /**
   * Creates the syntax of one document.
   *
   * @param policy - Decides which elements go on one line and which attributes are wrapped.
   * @param topLevel - The top-level nodes of the document, where paths start.
   */
  constructor(policy: LayoutPolicy, topLevel: ReadonlySet<Node>) {
    this.#policy = policy;
    this.#topLevel = topLevel;
    this.#invoice = Invoice.of([...topLevel].find(isElement));
    this.paths = new XmlPaths(topLevel, this.#invoice);
  }

  /**
   * Returns how a node is laid out: elements are blocks or leaves, other nodes are lines.
   *
   * @param node - A node.
   * @returns Its shape.
   */
  shapeOf(node: Node): Shape<Node> {
    if (!isElement(node)) return LINE;
    const layout = this.#layoutOf(node);
    return layout.kind === "block" ? { kind: "block", children: layout.children } : LEAF;
  }

  /**
   * Returns the element a node is in.
   *
   * @param node - A node.
   * @returns The parent element, or null at the top level.
   */
  parentOf(node: Node): Node | null {
    if (this.#topLevel.has(node)) return null;
    const parent = node.parentNode;
    return parent && isElement(parent) ? parent : null;
  }

  /**
   * Writes an opening tag, an element on one line, or a node that is not an element.
   *
   * @param node - The node.
   * @param sink - Where the tokens go.
   */
  writeLine(node: Node, sink: TokenSink): void {
    const writer = new XmlWriter(sink);
    if (!isElement(node)) {
      writer.ownLine(node);
      return;
    }
    const layout = this.#layoutOf(node);
    const wrapAttributes = this.#policy.wrapsAttributes(node);
    if (layout.kind === "block") writer.openingTag(node, { selfClosing: false, wrapAttributes });
    else writer.leaf(node, layout, wrapAttributes);
  }

  /**
   * Writes the closing tag of an element.
   *
   * @param node - The element.
   * @param sink - Where the tokens go.
   */
  writeClosingLine(node: Node, sink: TokenSink): void {
    if (isElement(node)) new XmlWriter(sink).closingTag(node);
  }

  /**
   * Tells whether an element is inside `xml:space="preserve"` and so shown exactly as in the file.
   *
   * @param node - An element on one line.
   * @returns The reason, or null.
   */
  verbatimReason(node: Node): string | null {
    return isElement(node) && this.#layoutOf(node).kind === "verbatim" ? VERBATIM_REASON : null;
  }

  /**
   * Returns the namespace a prefix stands for, as the declaration that binds it, or the business
   * term of a tag in an e-invoice.
   *
   * @param node - The element whose line the token is on. Its scope decides the namespace.
   * @param kind - What the token is. Only prefixes and tag names have hints.
   * @param text - The prefix with its colon, such as `cbc:`, or the tag name without it.
   * @returns For example `xmlns:cbc="urn:…"` or `BT-1 Invoice number`, a note that the prefix is
   *   not declared, or null.
   */
  tokenHint(node: Node, kind: TokenKind, text: string): string | null {
    if (!isElement(node)) return null;
    // A line can hold other elements than its own, which are not looked up
    if (kind === "tagName") return text === node.localName ? this.describe(node) : null;
    if (kind !== "prefix") return null;
    const prefix = text.replace(/:$/, "");
    const uri = node.lookupNamespaceURI(prefix);
    return uri === null ? m.prefixNotDeclared({ prefix }) : `xmlns:${prefix}="${uri}"`;
  }

  /**
   * Returns the business term an element holds in an e-invoice.
   *
   * @param node - A node.
   * @returns For example `BT-1 Invoice number`, or null outside of e-invoices and where EN 16931
   *   has no term for the element.
   */
  describe(node: Node): string | null {
    const term = isElement(node) ? this.#invoice?.termOf(node) : null;
    return term ? `${term.id} ${term[getLocale()]}` : null;
  }

  /**
   * Checks whether the amounts of an e-invoice add up.
   *
   * @returns What was found, or null outside of e-invoices and where there is nothing to check.
   */
  checkSums(): Checks<Node> | null {
    return this.#invoice && checkSums(this.#invoice);
  }

  /**
   * Returns the text of an element, with entity and character references resolved.
   *
   * @remarks
   * Elements with other elements inside have no text of their own, except inside
   * `xml:space="preserve"`, where they are shown as in the file. Then the text of all of them is
   * given.
   *
   * @param node - An element.
   * @returns Its text, without the whitespace around it unless `xml:space="preserve"` keeps
   *   it, or null for an element that holds other elements.
   */
  textOf(node: Node): string | null {
    if (!isElement(node)) return null;
    const layout = this.#layoutOf(node);
    if (node.firstElementChild && layout.kind !== "verbatim") return null;
    const isVerbatim = layout.kind === "verbatim" || (layout.kind === "inline" && layout.isVerbatim);
    return isVerbatim ? node.textContent : node.textContent.trim();
  }

  /**
   * Returns the file a text holds when its element is an embedded file.
   *
   * @remarks
   * E-invoices and other formats embed files as base64 in an element with a `mimeCode` or
   * `filename` attribute, such as `cbc:EmbeddedDocumentBinaryObject` in UBL and
   * `ram:AttachmentBinaryObject` in CII.
   *
   * @param node - A line.
   * @returns The file, or null.
   */
  attachmentOf(node: Node): Attachment | null {
    const element = node.parentElement;
    if (!isText(node) || !element) return null;
    const mimeType = element.getAttribute("mimeCode");
    const fileName = element.getAttribute("filename");
    if (mimeType === null && fileName === null) return null;
    const base64 = element.textContent;
    if (!BASE64.test(base64)) return null;
    return { fileName: fileName?.trim() ?? "", mimeType: mimeType?.trim().toLowerCase() ?? "", base64 };
  }

  /**
   * Returns the layout of an element, worked out once.
   *
   * @param element - The element.
   * @returns Its layout.
   */
  #layoutOf(element: Element): Layout {
    let layout = this.#layouts.get(element);
    if (!layout) {
      layout = this.#policy.layoutOf(element);
      this.#layouts.set(element, layout);
    }
    return layout;
  }
}

/** XPaths, as written by Copy XPath and by validators, XPath queries, and the numbers of business terms in e-invoices. */
class XmlPaths implements PathSyntax<Node> {
  readonly kind = "xpath";
  readonly example = "/orders/order[2]/items";
  readonly queryExample: string;
  readonly #topLevel: ReadonlySet<Node>;
  readonly #invoice: Invoice | null;
  #root: Node | null = null;

  /**
   * Creates the paths of one document.
   *
   * @param topLevel - The top-level nodes, where paths start.
   * @param invoice - The e-invoice in the document, or null.
   */
  constructor(topLevel: ReadonlySet<Node>, invoice: Invoice | null) {
    this.#topLevel = topLevel;
    this.#invoice = invoice;
    this.queryExample = invoice ? "BT-131" : "//order[@status='open']";
  }

  /**
   * Returns the step of an element, with its `id` or `name` as the label.
   *
   * @param node - An element.
   * @returns The step, such as `item[2]`.
   */
  stepOf(node: Node): PathStep {
    if (!isElement(node)) return { text: node.nodeName, label: "" };
    return { text: xpathStep(node), label: node.getAttribute("id") ?? node.getAttribute("name") ?? "" };
  }

  /**
   * Returns the absolute XPath of an element.
   *
   * @param node - An element.
   * @returns The XPath, such as `/orders/order[2]/items`.
   */
  pathOf(node: Node): string {
    return isElement(node) ? xpathOf(node, this.#topLevel) : "";
  }

  /**
   * Tells whether text is an XPath, or the number of a business term in an e-invoice.
   *
   * @param text - Text in the search box.
   * @returns Whether it starts with `/`, or is a number such as `BT-131` in an e-invoice.
   */
  isPath(text: string): boolean {
    return text.trimStart().startsWith("/") || (this.#invoice !== null && TERM_ID.test(text));
  }

  /**
   * Finds the nodes an XPath selects, or the elements that hold a business term.
   *
   * @remarks
   * The browser evaluates XPath 1.0, with names read as written in the file. The paths of
   * validators that XPath 1.0 cannot read, such as `*:Invoice` or `Q{uri}Invoice`, are looked
   * up by {@link findByPath}.
   *
   * @param path - The XPath, or the number of the term.
   * @returns The nodes, or null if the XPath cannot be read or there is no such term.
   */
  findAll(path: string): readonly Node[] | null {
    if (this.#invoice && TERM_ID.test(path)) return this.#invoice.elementsOf(path.trim().toUpperCase());
    const found = evaluateXPath(path, this.#rootNode());
    if (found) return found.filter((node) => this.#isInFile(node));
    if (!canReadPath(path)) return null;
    const element = findByPath(path, this.#topLevel);
    return element ? [element] : [];
  }

  /**
   * Returns the node absolute paths start from: the parent of the top-level nodes.
   *
   * @remarks
   * The top-level nodes are taken out of the page before they are shown. Where they lost their
   * parent, they are put into an element of their own, so `/` has one node to start from. It is
   * not a fragment, because the browser does not evaluate XPath from one.
   *
   * @returns The parent of the top-level nodes.
   */
  #rootNode(): Node {
    if (this.#root) return this.#root;
    const nodes = [...this.#topLevel];
    const parent = nodes[0]?.parentNode;
    if (parent && nodes.every((node) => node.parentNode === parent)) {
      this.#root = parent;
    } else {
      const holder = (nodes[0]?.ownerDocument ?? document).createElementNS(null, "file");
      holder.append(...nodes.filter((node) => node.nodeType !== Node.DOCUMENT_TYPE_NODE));
      this.#root = holder;
    }
    return this.#root;
  }

  /**
   * Tells whether a node is part of the file rather than the node paths start from.
   *
   * @param node - A node an XPath selected.
   * @returns Whether it is a top-level node or inside one.
   */
  #isInFile(node: Node): boolean {
    for (let current: Node | null = node; current; current = current.parentNode) {
      if (this.#topLevel.has(current)) return true;
    }
    return false;
  }
}
