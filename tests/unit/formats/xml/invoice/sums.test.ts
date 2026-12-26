import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import type { Checks } from "../../../../../src/formats/core/syntax.ts";
import { Invoice } from "../../../../../src/formats/xml/invoice/invoice.ts";
import { checkSums } from "../../../../../src/formats/xml/invoice/sums.ts";
import { parseXml } from "../../../support/xml.ts";

const UBL = "urn:oasis:names:specification:ubl:schema:xsd";
const CII = "urn:un:unece:uncefact:data:standard";
const EN16931 = "urn:cen.eu:en16931:2017";

/** One line, allowance or charge of a test invoice: its net amount with the VAT category and rate. */
interface Part {
  /** The net amount. */
  readonly amount: string;
  /** The VAT category, `S` without it. */
  readonly category?: string;
  /** The VAT rate, `19` without it. */
  readonly rate?: string;
}

/** One line of a test invoice. */
interface Line extends Part {
  /** The quantity, `1` without it. */
  readonly quantity?: string;
  /** The unit of the quantity. */
  readonly unit?: string;
  /** The price, the amount of the line without it. */
  readonly price?: string;
  /** The quantity the price is for, with its unit. */
  readonly base?: readonly [quantity: string, unit?: string];
  /** The allowance on the line. */
  readonly allowance?: string;
  /** The charge on the line. */
  readonly charge?: string;
}

/** What a test invoice says. The parts left out are those of an invoice over 100.00 with 19 % VAT. */
interface Content {
  /** What it says it follows. */
  readonly specification?: string;
  /** Its lines. */
  readonly lines?: readonly Line[];
  /** Its allowances. */
  readonly allowances?: readonly Part[];
  /** Its charges. */
  readonly charges?: readonly Part[];
  /** Its VAT categories: the taxable amount in `amount`, and the tax. */
  readonly vat?: readonly (Part & {
    /** The tax. */
    readonly tax: string;
  })[];
  /** Its totals, by the number of the term. An empty text leaves one out. */
  readonly totals?: Partial<Record<TotalId, string>>;
  /** More XML at the end of the invoice. */
  readonly more?: string;
}

/** The totals of an invoice. */
type TotalId = "BT-106" | "BT-107" | "BT-108" | "BT-109" | "BT-110" | "BT-112" | "BT-113" | "BT-114" | "BT-115";

const LINES: readonly Line[] = [{ amount: "100.00" }];
const VAT = [{ amount: "100.00", tax: "19.00" }];
const TOTALS: Partial<Record<TotalId, string>> = {
  "BT-106": "100.00",
  "BT-109": "100.00",
  "BT-110": "19.00",
  "BT-112": "119.00",
  "BT-115": "119.00",
};

/**
 * Writes an element, or nothing if it has no text.
 *
 * @param name - The name of the element.
 * @param text - Its text.
 * @param attributes - Its attributes, as written in XML.
 * @returns The XML.
 */
function tag(name: string, text: string | undefined, attributes = ""): string {
  return text ? `<${name} ${attributes}>${text}</${name.split(" ")[0]}>` : "";
}

/**
 * Writes a test invoice in UBL.
 *
 * @param content - What it says.
 * @param type - `Invoice` or `CreditNote`.
 * @returns The XML.
 */
function ubl(content: Content = {}, type: "Invoice" | "CreditNote" = "Invoice"): string {
  const { specification = EN16931, lines = LINES, allowances = [], charges = [], vat = VAT, more = "" } = content;
  const totals = { ...TOTALS, ...content.totals };
  const category = (name: string, { category = "S", rate = "19" }: Part): string =>
    `<c:${name}><b:ID>${category}</b:ID>${tag("b:Percent", rate)}<c:TaxScheme><b:ID>VAT</b:ID></c:TaxScheme></c:${name}>`;
  const adjustment = (part: Part, isCharge: boolean): string =>
    `<c:AllowanceCharge><b:ChargeIndicator>${isCharge}</b:ChargeIndicator><b:Amount>${part.amount}</b:Amount>${category("TaxCategory", part)}</c:AllowanceCharge>`;
  const quantityName = type === "Invoice" ? "InvoicedQuantity" : "CreditedQuantity";
  return `<${type} xmlns="${UBL}:${type}-2" xmlns:c="${UBL}:CommonAggregateComponents-2" xmlns:b="${UBL}:CommonBasicComponents-2">
    ${tag("b:CustomizationID", specification)}<b:DocumentCurrencyCode>EUR</b:DocumentCurrencyCode>
    ${allowances.map((part) => adjustment(part, false)).join("")}${charges.map((part) => adjustment(part, true)).join("")}
    <c:TaxTotal>${tag("b:TaxAmount", totals["BT-110"], 'currencyID="EUR"')}
      ${vat.map((part) => `<c:TaxSubtotal><b:TaxableAmount>${part.amount}</b:TaxableAmount><b:TaxAmount>${part.tax}</b:TaxAmount>${category("TaxCategory", part)}</c:TaxSubtotal>`).join("")}
    </c:TaxTotal>
    <c:LegalMonetaryTotal>
      ${tag("b:LineExtensionAmount", totals["BT-106"])}${tag("b:TaxExclusiveAmount", totals["BT-109"])}
      ${tag("b:TaxInclusiveAmount", totals["BT-112"])}${tag("b:AllowanceTotalAmount", totals["BT-107"])}
      ${tag("b:ChargeTotalAmount", totals["BT-108"])}${tag("b:PrepaidAmount", totals["BT-113"])}
      ${tag("b:PayableRoundingAmount", totals["BT-114"])}${tag("b:PayableAmount", totals["BT-115"])}
    </c:LegalMonetaryTotal>
    ${lines
      .map(
        (line) => `<c:${type}Line>
          ${tag(`b:${quantityName}`, line.quantity ?? "1", line.unit ? `unitCode="${line.unit}"` : "")}
          <b:LineExtensionAmount>${line.amount}</b:LineExtensionAmount>
          ${line.allowance ? `<c:AllowanceCharge><b:ChargeIndicator>false</b:ChargeIndicator><b:Amount>${line.allowance}</b:Amount></c:AllowanceCharge>` : ""}
          ${line.charge ? `<c:AllowanceCharge><b:ChargeIndicator>true</b:ChargeIndicator><b:Amount>${line.charge}</b:Amount></c:AllowanceCharge>` : ""}
          <c:Item>${category("ClassifiedTaxCategory", line)}</c:Item>
          <c:Price><b:PriceAmount>${line.price ?? line.amount}</b:PriceAmount>
            ${tag("b:BaseQuantity", line.base?.[0], line.base?.[1] ? `unitCode="${line.base[1]}"` : "")}</c:Price>
        </c:${type}Line>`,
      )
      .join("")}${more}
  </${type}>`;
}

/**
 * Writes a test invoice in CII.
 *
 * @param content - What it says. Allowances, charges, prices and quantities are left out.
 * @returns The XML.
 */
function cii({ specification = EN16931, lines = LINES, vat = VAT, totals: given, more = "" }: Content = {}): string {
  const totals = { ...TOTALS, ...given };
  const tax = ({ category = "S", rate = "19" }: Part): string =>
    `<r:TypeCode>VAT</r:TypeCode><r:CategoryCode>${category}</r:CategoryCode>${tag("r:RateApplicablePercent", rate)}`;
  return `<x:CrossIndustryInvoice xmlns:x="${CII}:CrossIndustryInvoice:100" xmlns:r="${CII}:ReusableAggregateBusinessInformationEntity:100">
    <x:ExchangedDocumentContext><r:GuidelineSpecifiedDocumentContextParameter>${tag("r:ID", specification)}</r:GuidelineSpecifiedDocumentContextParameter></x:ExchangedDocumentContext>
    <x:SupplyChainTradeTransaction>
      ${lines.map((line) => `<r:IncludedSupplyChainTradeLineItem><r:SpecifiedLineTradeSettlement><r:ApplicableTradeTax>${tax(line)}</r:ApplicableTradeTax><r:SpecifiedTradeSettlementLineMonetarySummation><r:LineTotalAmount>${line.amount}</r:LineTotalAmount></r:SpecifiedTradeSettlementLineMonetarySummation></r:SpecifiedLineTradeSettlement></r:IncludedSupplyChainTradeLineItem>`).join("")}
      <r:ApplicableHeaderTradeSettlement><r:InvoiceCurrencyCode>EUR</r:InvoiceCurrencyCode>
        ${vat.map((part) => `<r:ApplicableTradeTax><r:CalculatedAmount>${part.tax}</r:CalculatedAmount><r:BasisAmount>${part.amount}</r:BasisAmount>${tax(part)}</r:ApplicableTradeTax>`).join("")}
        ${more}
        <r:SpecifiedTradeSettlementHeaderMonetarySummation>
          ${tag("r:LineTotalAmount", totals["BT-106"])}${tag("r:TaxBasisTotalAmount", totals["BT-109"])}
          ${tag("r:TaxTotalAmount", totals["BT-110"], 'currencyID="EUR"')}${tag("r:GrandTotalAmount", totals["BT-112"])}
          ${tag("r:TotalPrepaidAmount", totals["BT-113"])}${tag("r:DuePayableAmount", totals["BT-115"])}
        </r:SpecifiedTradeSettlementHeaderMonetarySummation>
      </r:ApplicableHeaderTradeSettlement>
    </x:SupplyChainTradeTransaction>
  </x:CrossIndustryInvoice>`;
}

/**
 * Checks the sums of an invoice.
 *
 * @param xml - The invoice.
 * @returns What the check found.
 * @throws When the XML is no invoice, or has no sums.
 */
function check(xml: string): Checks<Node> {
  const invoice = Invoice.of(parseXml(xml));
  const checks = invoice && checkSums(invoice);
  if (!checks) throw new Error("Nothing was checked");
  return checks;
}

/**
 * Returns the rules an invoice breaks.
 *
 * @param xml - The invoice.
 * @returns The rules, in the order they are checked.
 */
function brokenRules(xml: string): string[] {
  return check(xml).findings.map(({ rule }) => rule);
}

describe("checkSums", () => {
  test("finds nothing wrong in a correct invoice", () => {
    for (const xml of [ubl(), ubl({}, "CreditNote"), cii()]) {
      expect(check(xml)).toEqual({ findings: [], hints: [], done: 9, skipped: [] });
    }
  });

  test("says what is wrong, and at which element", () => {
    const [finding, ...others] = check(ubl({ totals: { "BT-115": "118.90" } })).findings;
    expect(others).toEqual([]);
    expect(finding?.text).toBe("Amount due for payment (BT-115) is 118.90, calculated 119.00");
    expect(finding?.rule).toBe("BR-CO-16");
    expect(finding?.node.nodeName).toBe("b:PayableAmount");
  });

  test("checks the sum of the lines", () => {
    const lines = [{ amount: "60.00" }, { amount: "40.00" }];
    expect(brokenRules(ubl({ lines }))).toEqual([]);
    const totals = { "BT-106": "100.01", "BT-109": "100.01" };
    expect(brokenRules(ubl({ lines, totals: { ...totals, "BT-112": "119.01", "BT-115": "119.01" } }))).toEqual([
      "BR-CO-10",
    ]);
  });

  test("checks the sums of allowances and charges", () => {
    const adjusted = {
      allowances: [{ amount: "10.00" }, { amount: "5.00" }],
      charges: [{ amount: "15.00" }],
      totals: { "BT-107": "15.00", "BT-108": "15.00" },
    };
    expect(brokenRules(ubl(adjusted))).toEqual([]);
    expect(brokenRules(ubl({ ...adjusted, totals: { "BT-107": "10.00", "BT-108": "10.00" } }))).toEqual([
      "BR-CO-11",
      "BR-CO-12",
    ]);
  });

  test("reports a missing total at the totals", () => {
    const [finding] = check(ubl({ allowances: [{ amount: "0.50" }] })).findings;
    expect(finding?.rule).toBe("BR-CO-11");
    expect(finding?.text).toBe("Sum of allowances on document level (BT-107) is missing, calculated 0.50");
    expect(finding?.node.nodeName).toBe("c:LegalMonetaryTotal");
  });

  test("checks the total without VAT, with VAT and the sum of the taxes", () => {
    expect(brokenRules(ubl({ totals: { "BT-109": "99.99", "BT-112": "118.99", "BT-115": "118.99" } }))).toEqual([
      "BR-CO-13",
    ]);
    expect(brokenRules(ubl({ totals: { "BT-110": "19.01", "BT-112": "119.01", "BT-115": "119.01" } }))).toEqual([
      "BR-CO-14",
    ]);
    expect(brokenRules(ubl({ totals: { "BT-112": "119.01", "BT-115": "119.01" } }))).toEqual(["BR-CO-15"]);
  });

  test("takes what is paid and the rounding into the amount due", () => {
    expect(brokenRules(ubl({ totals: { "BT-113": "19.02", "BT-114": "0.02", "BT-115": "100.00" } }))).toEqual([]);
    expect(brokenRules(ubl({ totals: { "BT-113": "19.02", "BT-115": "100.00" } }))).toEqual(["BR-CO-16"]);
  });

  test("adds amounts exactly, below zero too", () => {
    const lines = [{ amount: "0.10" }, { amount: "0.20" }, { amount: "-100.30" }];
    const totals = {
      "BT-106": "-100.00",
      "BT-109": "-100.00",
      "BT-110": "-19.00",
      "BT-112": "-119.00",
      "BT-115": "-119.00",
    };
    expect(brokenRules(ubl({ lines, vat: [{ amount: "-100.00", tax: "-19.00" }], totals }))).toEqual([]);
  });
});

describe("the VAT", () => {
  const rates = {
    lines: [
      { amount: "60.00", rate: "19.00" },
      { amount: "40.00", rate: "7" },
    ],
    vat: [
      { amount: "60.00", rate: "19", tax: "11.40" },
      { amount: "40.00", rate: "7", tax: "2.80" },
    ],
    totals: { "BT-110": "14.20", "BT-112": "114.20", "BT-115": "114.20" },
  };

  test("is checked for each rate", () => {
    expect(brokenRules(ubl(rates))).toEqual([]);
    expect(brokenRules(cii(rates))).toEqual([]);
    const [first, second] = rates.vat;
    const vat = [{ ...first, amount: "50.00" } as const, { ...second, amount: "50.00" } as const].map((part) => ({
      ...part,
      tax: part.tax ?? "",
    }));
    expect(brokenRules(ubl({ ...rates, vat }))).toEqual(["BR-S-08", "BR-CO-17", "BR-S-08"]);
  });

  test("may differ from the rate by less than 1", () => {
    const withTax = (tax: string): Content => {
      const gross = `1${tax}`;
      return { vat: [{ amount: "100.00", tax }], totals: { "BT-110": tax, "BT-112": gross, "BT-115": gross } };
    };
    expect(brokenRules(ubl(withTax("19.99")))).toEqual([]);
    expect(brokenRules(ubl(withTax("20.00")))).toEqual(["BR-CO-17"]);
  });

  test("allows different taxable amounts in UBL and CII, as the official rules do", () => {
    const standard = [{ amount: "100.99", tax: "19.00" }];
    expect(brokenRules(ubl({ vat: standard }))).toEqual([]);
    expect(brokenRules(cii({ vat: standard }))).toEqual(["BR-S-08"]);
    const exempt = {
      lines: [{ amount: "100.00", category: "E", rate: "0" }],
      vat: [{ amount: "100.99", category: "E", rate: "0", tax: "0.00" }],
      totals: { "BT-110": "0.00", "BT-112": "100.00", "BT-115": "100.00" },
    };
    expect(brokenRules(ubl(exempt))).toEqual(["BR-E-08"]);
    expect(brokenRules(cii(exempt))).toEqual([]);
  });

  test("names the rule of each category", () => {
    const rules = {
      Z: "BR-Z-08",
      AE: "BR-AE-08",
      K: "BR-IC-08",
      G: "BR-G-08",
      O: "BR-O-08",
      L: "BR-IG-08",
      M: "BR-IP-08",
    };
    for (const [category, rule] of Object.entries(rules)) {
      const content = (amount: string): Content => ({
        lines: [{ amount: "100.00", category, rate: "0" }],
        vat: [{ amount, category, rate: "0", tax: "0.00" }],
        totals: { "BT-110": "0.00", "BT-112": "100.00", "BT-115": "100.00" },
      });
      expect(brokenRules(ubl(content("100.00")))).toEqual([]);
      expect(brokenRules(ubl(content("102.00")))).toEqual([rule]);
    }
  });

  test("counts allowances and charges of the category in", () => {
    const adjusted = (charge: Part): Content => ({
      allowances: [{ amount: "20.00" }],
      charges: [charge],
      vat: [{ amount: "90.00", tax: "17.10" }],
      totals: {
        "BT-107": "20.00",
        "BT-108": "10.00",
        "BT-109": "90.00",
        "BT-110": "17.10",
        "BT-112": "107.10",
        "BT-115": "107.10",
      },
    });
    expect(brokenRules(ubl(adjusted({ amount: "10.00" })))).toEqual([]);
    expect(brokenRules(ubl(adjusted({ amount: "10.00", rate: "7" })))).toEqual(["BR-S-08"]);
  });
});

describe("the amount of a line", () => {
  test("is its quantity times its price, with its allowances and charges", () => {
    const lines: Line[] = [
      { amount: "33.30", quantity: "3", price: "11.10" },
      { amount: "33.35", quantity: "250", price: "13.34", base: ["100"] },
      { amount: "33.35", quantity: "2", price: "20.00", allowance: "10.00", charge: "3.35" },
    ];
    const { findings, hints } = check(ubl({ lines }));
    expect(findings).toEqual([]);
    expect(hints).toEqual([]);
  });

  test("is a hint when it isn't, and no wrong sum", () => {
    const withPrice = (price: string): Checks<Node> =>
      check(ubl({ lines: [{ amount: "100.00", quantity: "2", price }] }));
    expect(withPrice("50.01").hints).toEqual([]);
    const { findings, hints } = withPrice("50.02");
    expect(findings).toEqual([]);
    expect(hints.map(({ text, rule, node }) => [text, rule, node.nodeName])).toEqual([
      ["Invoice line net amount (BT-131) is 100.00, calculated 100.04", "", "b:LineExtensionAmount"],
    ]);
  });

  test("is not compared when the price is for another unit, or for none", () => {
    const line = { amount: "100.00", quantity: "2", price: "7.00", unit: "KGM" };
    expect(check(ubl({ lines: [{ ...line, base: ["1", "TNE"] }] })).hints).toEqual([]);
    expect(check(ubl({ lines: [{ ...line, base: ["0", "KGM"] }] })).hints).toEqual([]);
    expect(check(ubl({ lines: [{ ...line, base: ["1", "KGM"] }] })).hints).toHaveLength(1);
  });
});

describe("what goes beyond the rules", () => {
  const wrong = { totals: { "BT-115": "1.00" } };

  test("is a file that doesn't follow EN 16931 of 2017", () => {
    for (const specification of ["", "urn:www.cenbii.eu:transaction:biitrns010:ver2.0", "2.1"]) {
      const { findings, done, skipped } = check(ubl({ ...wrong, specification }));
      expect([findings, done]).toEqual([[], 0]);
      expect(skipped).toEqual(["Not checked: the invoice doesn't say that it follows EN 16931:2017."]);
    }
    const known = [`${EN16931}#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0`, "urn:factur-x.eu:1p0:basicwl"];
    for (const specification of known) expect(brokenRules(cii({ ...wrong, specification }))).toEqual(["BR-CO-16"]);
  });

  test("is the amount due in the profile MINIMUM, and with payments of a third party", () => {
    const minimum = check(cii({ ...wrong, specification: "urn:factur-x.eu:1p0:minimum" }));
    expect(minimum.findings).toEqual([]);
    expect(minimum.skipped).toEqual([
      "Not checked: the amount due, because the MINIMUM profile leaves out what was already paid.",
    ]);
    const thirdParty = check(ubl({ ...wrong, more: "<c:PrepaidPayment/>" }));
    expect(thirdParty.findings).toEqual([]);
    expect(thirdParty.skipped).toHaveLength(1);
  });

  test("is an invoice without lines, with lines in lines or with logistics charges", () => {
    const bare = check(cii({ lines: [] }));
    expect([bare.findings, bare.skipped.length]).toEqual([[], 1]);
    const nested = check(ubl({ lines: [{ amount: "1.00" }], more: "<c:SubInvoiceLine/>" }));
    expect([nested.findings, nested.skipped.length]).toEqual([[], 1]);
    const logistics =
      "<r:SpecifiedLogisticsServiceCharge><r:AppliedAmount>5</r:AppliedAmount></r:SpecifiedLogisticsServiceCharge>";
    const shipped = check(
      cii({
        vat: [{ amount: "105.00", tax: "19.95" }],
        totals: { "BT-110": "19.95", "BT-112": "119.95", "BT-115": "119.95" },
        more: logistics,
      }),
    );
    expect([shipped.findings, shipped.skipped.length]).toEqual([[], 1]);
  });

  test("is an amount that is not a number", () => {
    const { findings, skipped } = check(ubl({ totals: { "BT-115": "119,00" } }));
    expect(findings).toEqual([]);
    expect(skipped).toEqual(["Not checked: sums with 119,00, which is not a number."]);
  });
});

describe("the samples", () => {
  /**
   * Checks the sums of a sample.
   *
   * @param name - Its file name.
   * @returns What the check found.
   */
  const checkSample = (name: string): Checks<Node> =>
    check(readFileSync(`samples/${name}`, "utf8").replace(/^<\?xml.*\?>/, ""));

  for (const name of [
    "einvoice-ubl-simple.xml",
    "einvoice-xrechnung-ubl-large.xml",
    "zugferd-en16931.xml",
    "zugferd-extended.xml",
  ]) {
    test(`${name} adds up`, () => {
      const { findings, hints, done } = checkSample(name);
      expect([findings, hints]).toEqual([[], []]);
      expect(done).toBeGreaterThan(3);
    });
  }

  test("einvoice-wrong-sums.xml doesn't", () => {
    const { findings, hints } = checkSample("einvoice-wrong-sums.xml");
    expect(findings.map(({ rule }) => rule)).toEqual(["BR-CO-17", "BR-CO-15", "BR-CO-16"]);
    expect(hints).toHaveLength(1);
  });
});
