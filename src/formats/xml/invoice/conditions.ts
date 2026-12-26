/** The elements that say with a `ChargeIndicator` whether they are an allowance or a charge. */
const ADJUSTMENTS = new Set(["AllowanceCharge", "SpecifiedTradeAllowanceCharge"]);

/**
 * Tests that tell apart elements which have the same path but are different terms, by the
 * values next to them.
 */
export const CONDITIONS: ReadonlyMap<string, (element: Element) => boolean> = new Map([
  ["allowance", (element) => isCharge(element) === false],
  ["charge", (element) => isCharge(element) === true],
  ["vat", (element) => /^VAT?$/i.test(taxSchemeOf(element))],
  ["otherTax", (element) => !/^VAT?$/i.test(taxSchemeOf(element))],
  ["sepa", (element) => element.getAttribute("schemeID") === "SEPA"],
  ["notSepa", (element) => element.getAttribute("schemeID") !== "SEPA"],
  ["type50", (element) => documentTypeOf(element) === "50"],
  ["type130", (element) => documentTypeOf(element) === "130"],
  ["supporting", (element) => !["50", "130"].includes(documentTypeOf(element))],
  ["invoiceCurrency", (element) => !isInVatCurrency(element)],
  ["vatCurrency", (element) => isInVatCurrency(element)],
]);

/**
 * Tells whether an element meets a condition.
 *
 * @param element - The element.
 * @param condition - The name of the condition, or nothing for none.
 * @returns Whether it does.
 */
export function meets(element: Element, condition: string | undefined): boolean {
  return condition === undefined || CONDITIONS.get(condition)?.(element) === true;
}

/**
 * Returns the children of an element with a name.
 *
 * @param element - The element.
 * @param name - Their name without a prefix.
 * @returns The children, in the order of the file.
 */
export function childrenNamed(element: Element, name: string): Element[] {
  return Array.from(element.children).filter((child) => child.localName === name);
}

/**
 * Returns the text of the first child with a name.
 *
 * @param element - The element, or nothing.
 * @param name - The child's name without a prefix.
 * @returns The text without the spaces around it, empty if there is no such child.
 */
export function childText(element: Element | null | undefined, name: string): string {
  const child = element && childrenNamed(element, name)[0];
  return child ? child.textContent.trim() : "";
}

/**
 * Tells whether the allowance or charge an element belongs to is a charge.
 *
 * @param element - The allowance or charge, or something in it.
 * @returns Whether it is a charge, or undefined if it doesn't say.
 */
export function isCharge(element: Element): boolean | undefined {
  let current: Element | null = element;
  while (current && !ADJUSTMENTS.has(current.localName)) current = current.parentElement;
  const indicator = childText(current, "ChargeIndicator");
  if (indicator === "true" || indicator === "1") return true;
  return indicator === "false" || indicator === "0" ? false : undefined;
}

/**
 * Returns the tax a registration number is for: the scheme next to it in UBL, or the one it names in CII.
 *
 * @param element - The number.
 * @returns The scheme, such as `VAT`, `VA` or `FC`.
 */
function taxSchemeOf(element: Element): string {
  const scheme = element.parentElement && childrenNamed(element.parentElement, "TaxScheme")[0];
  return scheme ? childText(scheme, "ID") : (element.getAttribute("schemeID") ?? "");
}

/**
 * Returns the type code of the referenced document an element belongs to.
 *
 * @param element - The reference, or its number.
 * @returns The code, such as `130`, or an empty string.
 */
function documentTypeOf(element: Element): string {
  const reference = /Reference$|ReferencedDocument$/.test(element.localName) ? element : element.parentElement;
  return childText(reference, "DocumentTypeCode") || childText(reference, "TypeCode");
}

/**
 * Tells whether a VAT total is in the currency of the VAT accounts, where that is another one than
 * the currency of the invoice.
 *
 * @param element - The total.
 * @returns Whether it is.
 */
function isInVatCurrency(element: Element): boolean {
  const currency = element.getAttribute("currencyID");
  if (currency === null) return false;
  for (let current = element.parentElement; current; current = current.parentElement) {
    const invoice = childText(current, "DocumentCurrencyCode") || childText(current, "InvoiceCurrencyCode");
    if (invoice) return currency !== invoice && currency === childText(current, "TaxCurrencyCode");
  }
  return false;
}
