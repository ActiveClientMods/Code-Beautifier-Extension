/**
 * Checks whether the amounts of an e-invoice add up.
 *
 * @remarks
 * These are the calculation rules of EN 16931, with the tolerances of its official validation
 * rules, which differ between UBL and CII. They are only a small part of what a validator checks.
 * Where an invoice uses parts beyond EN 16931 that change a sum, the check is left out and the
 * reason given, rather than reported wrong. A line whose amount is not its quantity times its
 * price is only a hint, as no rule of EN 16931 forbids it: insurers, for example, state prices
 * with tax.
 *
 * @packageDocumentation
 */
import { m } from "../../../paraglide/messages";
import { getLocale } from "../../../paraglide/runtime";
import type { Checks, Finding } from "../../core/syntax";
import { Decimal } from "./decimal";
import type { Invoice, InvoiceFormat } from "./invoice";

const ONE = Decimal.parse("1") ?? Decimal.ZERO;
const HUNDRED = Decimal.parse("100") ?? Decimal.ZERO;
/** How far the amount of a line may be from its quantity and price, as in Peppol's rules. */
const LINE_TOLERANCE = Decimal.parse("0.02") ?? Decimal.ZERO;
/** The specifications the checks are made for: EN 16931 of 2017, and ZUGFeRD and Factur-X, whose smallest profiles don't name it. */
const KNOWN_SPECIFICATION = /^urn:(?:cen\.eu:en16931:2017|factur-x\.eu|zugferd)/i;
/** The smallest profile, which leaves out what was already paid. */
const MINIMUM = /:minimum$/i;
/** The VAT categories whose taxable amounts are summed up for each rate: standard, IGIC and IPSI. */
const CATEGORIES_BY_RATE = new Set(["S", "L", "M"]);
/** The VAT categories whose taxable amount may differ by less than 1, in each format. */
const LOOSE_CATEGORIES: Readonly<Record<InvoiceFormat, ReadonlySet<string>>> = {
  ubl: new Set(["S", "L", "M"]),
  cii: new Set(["AE", "E", "G", "K", "Z"]),
};
/** The rule for the taxable amount of each VAT category. */
const CATEGORY_RULES: Readonly<Record<string, string>> = {
  S: "BR-S-08",
  Z: "BR-Z-08",
  E: "BR-E-08",
  AE: "BR-AE-08",
  K: "BR-IC-08",
  G: "BR-G-08",
  O: "BR-O-08",
  L: "BR-IG-08",
  M: "BR-IP-08",
};

/** An amount that is not a number, which stops the check that needs it. */
class NotANumber extends Error {}

/** One sum to check. */
interface Sum {
  /** The number of the term that holds the sum. */
  readonly id: string;
  /** The element that holds it. If it is missing, a sum that is not zero is reported on the totals. */
  readonly element: Element | undefined;
  /** What it should be. */
  readonly expected: Decimal;
  /** The rule of EN 16931. */
  readonly rule: string;
  /** Tells whether a difference is small enough. Without it, there may be none. */
  readonly allows?: (difference: Decimal) => boolean;
}

/**
 * Checks the sums of an invoice.
 *
 * @param invoice - The invoice.
 * @returns What is wrong, how many sums were checked and what was not checked, or null if the
 *   invoice has no sums to check.
 */
export function checkSums(invoice: Invoice): Checks<Node> | null {
  const sums = new Sums(invoice);
  sums.check();
  return sums.done > 0 || sums.skipped.size > 0
    ? { findings: sums.findings, hints: sums.hints, done: sums.done, skipped: [...sums.skipped] }
    : null;
}

/** The checks of one invoice, and what they found. */
class Sums {
  /** The sums that are wrong. */
  readonly findings: Finding<Node>[] = [];
  /** The lines whose amount is not their quantity times their price. */
  readonly hints: Finding<Node>[] = [];
  /** What was not checked, with the reason. */
  readonly skipped = new Set<string>();
  /** How many sums were checked. */
  done = 0;

  readonly #invoice: Invoice;
  /** What the invoice says it follows, such as `urn:cen.eu:en16931:2017`. */
  readonly #specification: string;
  readonly #lines: readonly Element[];
  /** Whether lines have lines of their own, which EN 16931 doesn't know. */
  readonly #hasSubLines: boolean;
  /** Whether the invoice has logistics charges, which are not among the charges of EN 16931. */
  readonly #hasLogistics: boolean;

  /**
   * Prepares the checks of an invoice.
   *
   * @param invoice - The invoice.
   */
  constructor(invoice: Invoice) {
    this.#invoice = invoice;
    this.#specification = this.#first("BT-24")?.textContent.trim() ?? "";
    this.#lines = this.#all("BG-25");
    this.#hasSubLines =
      invoice.has("SubInvoiceLine") || invoice.has("ParentLineID") || invoice.has("LineStatusReasonCode");
    this.#hasLogistics = invoice.has("SpecifiedLogisticsServiceCharge");
  }

  /** Checks every sum, from the lines to the amount due. */
  check(): void {
    if (!KNOWN_SPECIFICATION.test(this.#specification)) {
      this.skipped.add(m.sumsSkippedSpecification());
      return;
    }
    if (this.#hasSubLines) this.skipped.add(m.sumsSkippedSubLines());
    else this.#checkLines();
    this.#checkAdjustments();
    this.#try(() => {
      this.#checkNet();
    });
    this.#checkVat();
    this.#try(() => {
      this.#checkGross();
    });
    this.#try(() => {
      this.#checkDue();
    });
  }

  /** Compares the net amount of each line with its quantity and price, and checks their total. */
  #checkLines(): void {
    if (this.#lines.length === 0) {
      this.skipped.add(m.sumsSkippedNoLines());
      return;
    }
    const parts = {
      net: this.#byGroup("BT-131"),
      quantity: this.#byGroup("BT-129"),
      price: this.#byGroup("BT-146"),
      base: this.#byGroup("BT-149"),
      allowances: this.#byGroup("BT-136"),
      charges: this.#byGroup("BT-141"),
    };
    for (const line of this.#lines) {
      const [net] = parts.net.get(line) ?? [];
      const [quantity] = parts.quantity.get(line) ?? [];
      const [price] = parts.price.get(line) ?? [];
      const base = parts.base.get(line)?.find((element) => element.parentElement === price?.parentElement);
      if (!net || !quantity || !price || !haveSameUnit(quantity, base)) continue;
      this.#try(() => {
        const perUnit = base ? amountOf(base) : ONE;
        if (perUnit.compare(Decimal.ZERO) === 0) return;
        const expected = amountOf(quantity)
          .times(amountOf(price))
          .dividedBy(perUnit)
          .minus(sumOf(parts.allowances.get(line)))
          .plus(sumOf(parts.charges.get(line)));
        this.#hintAtLine(net, expected.rounded());
      });
    }
    this.#try(() => {
      const total = this.#first("BT-106");
      if (total) this.#compare({ id: "BT-106", element: total, expected: this.#sum("BT-131"), rule: "BR-CO-10" });
    });
  }

  /**
   * Notes a line whose net amount is not its quantity times its price, with its allowances and charges.
   *
   * @param net - The element with the net amount.
   * @param calculated - The amount from the quantity and the price.
   */
  #hintAtLine(net: Element, calculated: Decimal): void {
    if (amountOf(net).minus(calculated).abs().compare(LINE_TOLERANCE) <= 0) return;
    this.hints.push({ text: this.#describe("BT-131", net, calculated), node: net, rule: "" });
  }

  /** Checks the totals of the allowances and the charges on the whole invoice. */
  #checkAdjustments(): void {
    if (this.#all("BG-22").length === 0) return;
    this.#try(() => {
      this.#compare({
        id: "BT-107",
        element: this.#first("BT-107"),
        expected: this.#sum("BT-92"),
        rule: "BR-CO-11",
      });
    });
    if (this.#hasLogistics) {
      this.skipped.add(m.sumsSkippedLogistics());
      return;
    }
    this.#try(() => {
      this.#compare({
        id: "BT-108",
        element: this.#first("BT-108"),
        expected: this.#sum("BT-99"),
        rule: "BR-CO-12",
      });
    });
  }

  /** Checks the total without VAT. */
  #checkNet(): void {
    const lines = this.#first("BT-106");
    const net = this.#first("BT-109");
    if (!lines || !net) return;
    const expected = amountOf(lines).minus(this.#amount("BT-107")).plus(this.#amount("BT-108"));
    this.#compare({ id: "BT-109", element: net, expected, rule: "BR-CO-13" });
  }

  /** Checks the taxable amount and the tax of each VAT category, and the total of the taxes. */
  #checkVat(): void {
    const breakdowns = this.#all("BG-23");
    if (breakdowns.length === 0) return;
    const taxable = this.#byGroup("BT-116");
    const tax = this.#byGroup("BT-117");
    const categories = this.#byGroup("BT-118");
    const rates = this.#byGroup("BT-119");
    const taxableByCategory = this.#taxableByCategory();
    for (const breakdown of breakdowns) {
      const [base] = taxable.get(breakdown) ?? [];
      const [amount] = tax.get(breakdown) ?? [];
      const [rate] = rates.get(breakdown) ?? [];
      const category = categories.get(breakdown)?.[0]?.textContent.trim() ?? "";
      const rule = CATEGORY_RULES[category];
      if (base && rule && taxableByCategory) {
        this.#try(() => {
          this.#compare({
            id: "BT-116",
            element: base,
            expected: taxableByCategory(category, rate),
            rule,
            ...(LOOSE_CATEGORIES[this.#invoice.format].has(category) ? { allows: isLessThanOne } : {}),
          });
        });
      }
      if (base && amount) {
        this.#try(() => {
          const percent = rate ? amountOf(rate) : Decimal.ZERO;
          const expected = amountOf(base).times(percent).dividedBy(HUNDRED);
          this.#compare({ id: "BT-117", element: amount, expected, rule: "BR-CO-17", allows: isLessThanOne });
        });
      }
    }
    this.#try(() => {
      const total = this.#first("BT-110");
      if (total) this.#compare({ id: "BT-110", element: total, expected: this.#sum("BT-117"), rule: "BR-CO-14" });
    });
  }

  /**
   * Prepares the sum of the lines, allowances and charges of each VAT category.
   *
   * @returns Returns the taxable amount of a category, for its rate if the category has several,
   *   or null if the invoice doesn't say what it is made of.
   */
  #taxableByCategory(): ((category: string, rate: Element | undefined) => Decimal) | null {
    if (this.#hasSubLines || this.#hasLogistics || this.#lines.length === 0) return null;
    const parts = [
      { groups: this.#lines, amount: "BT-131", category: "BT-151", rate: "BT-152", isAdded: true },
      { groups: this.#all("BG-20"), amount: "BT-92", category: "BT-95", rate: "BT-96", isAdded: false },
      { groups: this.#all("BG-21"), amount: "BT-99", category: "BT-102", rate: "BT-103", isAdded: true },
    ].flatMap(({ groups, amount, category, rate, isAdded }) => {
      const [amounts, categories, rates] = [this.#byGroup(amount), this.#byGroup(category), this.#byGroup(rate)];
      return groups.map((group) => ({
        amount: amounts.get(group)?.[0],
        category: categories.get(group)?.[0]?.textContent.trim(),
        rate: rates.get(group)?.[0],
        isAdded,
      }));
    });
    return (category, rate) => {
      let sum = Decimal.ZERO;
      for (const part of parts) {
        if (part.category !== category || !part.amount) continue;
        if (CATEGORIES_BY_RATE.has(category) && !haveSameAmount(part.rate, rate)) continue;
        const amount = amountOf(part.amount);
        sum = part.isAdded ? sum.plus(amount) : sum.minus(amount);
      }
      return sum;
    };
  }

  /** Checks the total with VAT. */
  #checkGross(): void {
    const net = this.#first("BT-109");
    const gross = this.#first("BT-112");
    if (!net || !gross) return;
    const expected = amountOf(net).plus(this.#amount("BT-110"));
    this.#compare({ id: "BT-112", element: gross, expected, rule: "BR-CO-15" });
  }

  /** Checks the amount due. */
  #checkDue(): void {
    const gross = this.#first("BT-112");
    const due = this.#first("BT-115");
    if (!gross || !due) return;
    if (this.#invoice.has("PrepaidPayment")) {
      this.skipped.add(m.sumsSkippedThirdParty());
      return;
    }
    if (MINIMUM.test(this.#specification)) {
      this.skipped.add(m.sumsSkippedMinimum());
      return;
    }
    const expected = amountOf(gross).minus(this.#amount("BT-113")).plus(this.#amount("BT-114"));
    this.#compare({ id: "BT-115", element: due, expected, rule: "BR-CO-16" });
  }

  /**
   * Compares a sum with what it should be, and notes it if it is wrong.
   *
   * @param sum - The sum.
   */
  #compare({ id, element, expected, rule, allows }: Sum): void {
    const calculated = expected.rounded();
    const difference = (element ? amountOf(element) : Decimal.ZERO).minus(calculated).abs();
    this.done++;
    if (difference.compare(Decimal.ZERO) === 0 || allows?.(difference)) return;
    const node = element ?? this.#first("BG-22");
    if (!node) return;
    this.findings.push({ text: this.#describe(id, element, calculated), node, rule });
  }

  /**
   * Says what an amount is and what it should be.
   *
   * @param id - The number of its term.
   * @param element - The element that holds it, or undefined if it is missing.
   * @param calculated - The calculated amount.
   * @returns The text.
   */
  #describe(id: string, element: Element | undefined, calculated: Decimal): string {
    const name = `${this.#invoice.nameOf(id, getLocale())} (${id})`;
    return element
      ? m.sumWrong({ name, value: element.textContent.trim(), calculated: calculated.toString() })
      : m.sumMissing({ name, calculated: calculated.toString() });
  }

  /**
   * Runs a check, and notes an amount in it that is not a number.
   *
   * @param check - The check.
   * @throws When the check fails for another reason.
   */
  #try(check: () => void): void {
    try {
      check();
    } catch (error) {
      if (!(error instanceof NotANumber)) throw error;
      this.skipped.add(m.sumsSkippedNumber({ value: error.message }));
    }
  }

  /**
   * Returns the elements that hold a term.
   *
   * @param id - The number of the term.
   * @returns The elements.
   */
  #all(id: string): readonly Element[] {
    return this.#invoice.elementsOf(id) ?? [];
  }

  /**
   * Returns the first element that holds a term.
   *
   * @param id - The number of the term.
   * @returns The element, or undefined if the invoice doesn't have the term.
   */
  #first(id: string): Element | undefined {
    return this.#all(id)[0];
  }

  /**
   * Returns the amount in the first element that holds a term.
   *
   * @param id - The number of the term.
   * @returns The amount, zero if the invoice doesn't have the term.
   */
  #amount(id: string): Decimal {
    const element = this.#first(id);
    return element ? amountOf(element) : Decimal.ZERO;
  }

  /**
   * Adds up all amounts of a term.
   *
   * @param id - The number of the term.
   * @returns The sum.
   */
  #sum(id: string): Decimal {
    return sumOf(this.#all(id));
  }

  /**
   * Sorts the elements that hold a term by the group they are in: a line, an allowance or charge
   * on the whole invoice, or a VAT category.
   *
   * @param id - The number of the term.
   * @returns The elements in each group.
   */
  #byGroup(id: string): ReadonlyMap<Element | null, readonly Element[]> {
    const groups = new Set([...this.#lines, ...["BG-20", "BG-21", "BG-23"].flatMap((group) => this.#all(group))]);
    return Map.groupBy(this.#all(id), (element) => {
      let current: Element | null = element;
      while (current && !groups.has(current)) current = current.parentElement;
      return current;
    });
  }
}

/**
 * Reads the amount in an element.
 *
 * @param element - The element.
 * @returns The amount.
 * @throws When its text is not a number.
 */
function amountOf(element: Element): Decimal {
  const amount = Decimal.parse(element.textContent);
  if (!amount) throw new NotANumber(element.textContent.trim());
  return amount;
}

/**
 * Adds up the amounts in elements.
 *
 * @param elements - The elements, or nothing.
 * @returns The sum.
 */
function sumOf(elements: readonly Element[] = []): Decimal {
  return elements.reduce((sum, element) => sum.plus(amountOf(element)), Decimal.ZERO);
}

/**
 * Tells whether a price is for the unit the quantity is in.
 *
 * @param quantity - The invoiced quantity.
 * @param base - The quantity the price is for, if the invoice says.
 * @returns Whether both have the same unit, or one has none.
 */
function haveSameUnit(quantity: Element, base: Element | undefined): boolean {
  const unit = quantity.getAttribute("unitCode");
  const baseUnit = base?.getAttribute("unitCode");
  return !unit || !baseUnit || unit === baseUnit;
}

/**
 * Tells whether two elements hold the same number, such as `19` and `19.00`.
 *
 * @param a - An element, or nothing.
 * @param b - Another element, or nothing.
 * @returns Whether they do, or both are missing.
 */
function haveSameAmount(a: Element | undefined, b: Element | undefined): boolean {
  return a && b ? amountOf(a).compare(amountOf(b)) === 0 : a === b;
}

/**
 * Tells whether a difference is less than 1, which the official rules allow for some sums.
 *
 * @param difference - The difference, zero or more.
 * @returns Whether it is.
 */
function isLessThanOne(difference: Decimal): boolean {
  return difference.compare(ONE) < 0;
}
