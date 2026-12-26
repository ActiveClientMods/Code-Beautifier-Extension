import { childrenNamed, meets } from "./conditions";
import { type Term, TERMS } from "./terms";

/** The two ways to write an e-invoice: UBL, and CII, which ZUGFeRD and Factur-X use. */
export type InvoiceFormat = "ubl" | "cii";

/** The root elements of e-invoices, with their namespace. */
const ROOTS: Readonly<Record<string, InvoiceFormat>> = {
  "{urn:oasis:names:specification:ubl:schema:xsd:Invoice-2}Invoice": "ubl",
  "{urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2}CreditNote": "ubl",
  "{urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100}CrossIndustryInvoice": "cii",
};

/** Where a term is, split into its parts. */
interface ParsedPlace {
  /** The term. */
  readonly term: Term;
  /** The local names from the root element's child down. */
  readonly steps: readonly string[];
  /** The attribute that holds the term, or an empty string if the element does. */
  readonly attribute: string;
  /** What the element has to meet to be this term, if other terms have the same path. */
  readonly condition: string | undefined;
}

/** The places of the terms in each format, by the path of their element. Made when first needed. */
const placesByPath = new Map<InvoiceFormat, ReadonlyMap<string, readonly ParsedPlace[]>>();

/**
 * Returns the places of all terms in a format.
 *
 * @param format - The format.
 * @returns The places that hold their term in an element, by its path from the root element.
 */
function elementPlaces(format: InvoiceFormat): ReadonlyMap<string, readonly ParsedPlace[]> {
  let places = placesByPath.get(format);
  if (!places) {
    const parsed = TERMS.flatMap((term) => placesOf(term, format)).filter(({ attribute }) => !attribute);
    places = Map.groupBy(parsed, ({ steps }) => steps.join("/"));
    placesByPath.set(format, places);
  }
  return places;
}

/**
 * Splits the places of a term into their parts.
 *
 * @param term - The term.
 * @param format - The format of the invoice.
 * @returns The places.
 */
function placesOf(term: Term, format: InvoiceFormat): ParsedPlace[] {
  return term[format].map((place) => {
    const [path = "", condition] = place.split("?");
    const steps = path.split("/");
    const attribute = steps.at(-1)?.startsWith("@") ? (steps.pop()?.slice(1) ?? "") : "";
    return { term, steps, attribute, condition };
  });
}

/**
 * An e-invoice in UBL or CII, which knows the business terms of its elements.
 *
 * @remarks
 * Elements are told apart by their names without prefixes, as each file may choose its own.
 */
export class Invoice {
  readonly #root: Element;
  readonly #format: InvoiceFormat;

  /**
   * Creates the invoice of a root element.
   *
   * @param root - The root element.
   * @param format - How the invoice is written.
   */
  private constructor(root: Element, format: InvoiceFormat) {
    this.#root = root;
    this.#format = format;
  }

  /**
   * Reads a root element as an e-invoice.
   *
   * @param root - The root element of a file, or nothing.
   * @returns The invoice, or null if the file is something else.
   */
  static of(root: Element | undefined): Invoice | null {
    const format = root && ROOTS[`{${root.namespaceURI ?? ""}}${root.localName}`];
    return format ? new Invoice(root, format) : null;
  }

  /**
   * Returns the term an element holds.
   *
   * @param element - An element of the invoice.
   * @returns The term, or null if EN 16931 has none for it.
   */
  termOf(element: Element): Term | null {
    const steps: string[] = [];
    let current: Element | null = element;
    while (current && current !== this.#root) {
      steps.unshift(current.localName);
      current = current.parentElement;
    }
    const places = elementPlaces(this.#format).get(steps.join("/"));
    return places?.find(({ condition }) => meets(element, condition))?.term ?? null;
  }

  /**
   * Finds the elements that hold a term, or whose attribute does.
   *
   * @param id - The number of the term, such as `BT-131`.
   * @returns The elements in the order of the file, or null if there is no such term.
   */
  elementsOf(id: string): Element[] | null {
    const term = TERMS.find((candidate) => candidate.id === id);
    if (!term) return null;
    const found = placesOf(term, this.#format).flatMap(({ steps, attribute, condition }) => {
      let elements = [this.#root];
      for (const step of steps) elements = elements.flatMap((element) => childrenNamed(element, step));
      return elements.filter((element) => (!attribute || element.hasAttribute(attribute)) && meets(element, condition));
    });
    return found.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  }
}
