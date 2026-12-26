import { beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CONDITIONS } from "../../../../../src/formats/xml/invoice/conditions.ts";
import { Invoice } from "../../../../../src/formats/xml/invoice/invoice.ts";
import { TERMS } from "../../../../../src/formats/xml/invoice/terms.ts";
import { parseXml } from "../../../support/xml.ts";

const UBL = "urn:oasis:names:specification:ubl:schema:xsd";
const CII = "urn:un:unece:uncefact:data:standard";

/**
 * Reads XML as an e-invoice.
 *
 * @param xml - The XML.
 * @returns The invoice.
 * @throws When it is none.
 */
function invoiceOf(xml: string): Invoice {
  const invoice = Invoice.of(parseXml(xml));
  if (!invoice) throw new Error("Not an invoice");
  return invoice;
}

/**
 * Returns the texts of the elements that hold a term.
 *
 * @param invoice - The invoice.
 * @param id - The number of the term.
 * @returns The texts.
 */
function textsOf(invoice: Invoice, id: string): string[] | undefined {
  return invoice.elementsOf(id)?.map((element) => element.textContent.trim());
}

describe("Invoice.of", () => {
  test("knows invoices by their namespace, whatever the prefix", () => {
    expect(Invoice.of(parseXml(`<x:Invoice xmlns:x="${UBL}:Invoice-2"/>`))).not.toBeNull();
    expect(Invoice.of(parseXml(`<CreditNote xmlns="${UBL}:CreditNote-2"/>`))).not.toBeNull();
    expect(Invoice.of(parseXml(`<a:CrossIndustryInvoice xmlns:a="${CII}:CrossIndustryInvoice:100"/>`))).not.toBeNull();
  });

  test("reads nothing else as an invoice", () => {
    expect(Invoice.of(parseXml("<Invoice/>"))).toBeNull();
    expect(Invoice.of(parseXml(`<Order xmlns="${UBL}:Order-2"/>`))).toBeNull();
    expect(Invoice.of(undefined)).toBeNull();
  });
});

describe("terms in UBL", () => {
  let invoice: Invoice;
  beforeAll(() => {
    invoice = invoiceOf(`
      <q:Invoice xmlns:q="${UBL}:Invoice-2" xmlns:b="urn:cbc" xmlns:a="urn:cac">
        <b:ID>R1</b:ID><b:DocumentCurrencyCode>EUR</b:DocumentCurrencyCode><b:TaxCurrencyCode>SEK</b:TaxCurrencyCode>
        <a:AdditionalDocumentReference><b:ID>object</b:ID><b:DocumentTypeCode>130</b:DocumentTypeCode></a:AdditionalDocumentReference>
        <a:AdditionalDocumentReference><b:ID>timesheet</b:ID></a:AdditionalDocumentReference>
        <a:AccountingSupplierParty><a:Party>
          <a:PartyIdentification><b:ID schemeID="SEPA">DE98ZZZ</b:ID></a:PartyIdentification>
          <a:PartyIdentification><b:ID>S1</b:ID></a:PartyIdentification>
          <a:PartyTaxScheme><b:CompanyID>DE123</b:CompanyID><a:TaxScheme><b:ID>VAT</b:ID></a:TaxScheme></a:PartyTaxScheme>
          <a:PartyTaxScheme><b:CompanyID>12/345</b:CompanyID><a:TaxScheme><b:ID>FC</b:ID></a:TaxScheme></a:PartyTaxScheme>
        </a:Party></a:AccountingSupplierParty>
        <a:AllowanceCharge><b:ChargeIndicator>false</b:ChargeIndicator><b:Amount>5</b:Amount></a:AllowanceCharge>
        <a:AllowanceCharge><b:ChargeIndicator>true</b:ChargeIndicator><b:Amount>7</b:Amount></a:AllowanceCharge>
        <a:TaxTotal><b:TaxAmount currencyID="EUR">19</b:TaxAmount></a:TaxTotal>
        <a:TaxTotal><b:TaxAmount currencyID="SEK">210</b:TaxAmount></a:TaxTotal>
        <a:InvoiceLine><b:ID>1</b:ID><b:InvoicedQuantity unitCode="C62">3</b:InvoicedQuantity><b:Extra/></a:InvoiceLine>
        <a:InvoiceLine><b:ID>2</b:ID><b:InvoicedQuantity>4</b:InvoicedQuantity></a:InvoiceLine>
      </q:Invoice>`);
  });

  test("tells elements with the same path apart", () => {
    expect(textsOf(invoice, "BT-18")).toEqual(["object"]);
    expect(textsOf(invoice, "BT-122")).toEqual(["timesheet"]);
    expect(textsOf(invoice, "BT-29")).toEqual(["S1"]);
    expect(textsOf(invoice, "BT-90")).toEqual(["DE98ZZZ"]);
    expect(textsOf(invoice, "BT-31")).toEqual(["DE123"]);
    expect(textsOf(invoice, "BT-32")).toEqual(["12/345"]);
    expect(textsOf(invoice, "BT-92")).toEqual(["5"]);
    expect(textsOf(invoice, "BT-99")).toEqual(["7"]);
    expect(textsOf(invoice, "BT-110")).toEqual(["19"]);
    expect(textsOf(invoice, "BT-111")).toEqual(["210"]);
  });

  test("finds the terms of every line, and those in attributes", () => {
    expect(textsOf(invoice, "BT-126")).toEqual(["1", "2"]);
    expect(textsOf(invoice, "BT-1")).toEqual(["R1"]);
    expect(textsOf(invoice, "BT-130")).toEqual(["3"]);
  });

  test("tells a term that is not in the file from one that does not exist", () => {
    expect(invoice.elementsOf("BT-13")).toEqual([]);
    expect(invoice.elementsOf("BT-999")).toBeNull();
  });

  test("knows no term for elements outside EN 16931", () => {
    const [line] = invoice.elementsOf("BG-25") ?? [];
    const extra = line?.lastElementChild;
    expect(line && invoice.termOf(line)?.id).toBe("BG-25");
    expect(extra && invoice.termOf(extra)).toBeNull();
  });
});

describe("terms in a UBL credit note", () => {
  test("reads its own names of the type and the lines", () => {
    const invoice = invoiceOf(
      `<CreditNote xmlns="${UBL}:CreditNote-2"><CreditNoteTypeCode>381</CreditNoteTypeCode>` +
        "<CreditNoteLine><CreditedQuantity>2</CreditedQuantity></CreditNoteLine></CreditNote>",
    );
    expect(textsOf(invoice, "BT-3")).toEqual(["381"]);
    expect(textsOf(invoice, "BT-129")).toEqual(["2"]);
  });
});

describe("terms in CII", () => {
  test("tells elements with the same path apart", () => {
    const invoice = invoiceOf(`
      <r:CrossIndustryInvoice xmlns:r="${CII}:CrossIndustryInvoice:100" xmlns:a="urn:ram" xmlns:u="urn:udt">
        <r:SupplyChainTradeTransaction>
          <a:ApplicableHeaderTradeAgreement><a:SellerTradeParty>
            <a:SpecifiedTaxRegistration><a:ID schemeID="FC">201/113</a:ID></a:SpecifiedTaxRegistration>
            <a:SpecifiedTaxRegistration><a:ID schemeID="VA">DE123</a:ID></a:SpecifiedTaxRegistration>
          </a:SellerTradeParty><a:SellerTaxRepresentativeTradeParty>
            <a:SpecifiedTaxRegistration><a:ID schemeID="FC">99/7</a:ID></a:SpecifiedTaxRegistration>
            <a:SpecifiedTaxRegistration><a:ID schemeID="VA">DE456</a:ID></a:SpecifiedTaxRegistration>
          </a:SellerTaxRepresentativeTradeParty></a:ApplicableHeaderTradeAgreement>
          <a:ApplicableHeaderTradeSettlement>
            <a:SpecifiedTradeAllowanceCharge><a:ChargeIndicator><u:Indicator>true</u:Indicator></a:ChargeIndicator>
              <a:ActualAmount>7</a:ActualAmount></a:SpecifiedTradeAllowanceCharge>
          </a:ApplicableHeaderTradeSettlement>
        </r:SupplyChainTradeTransaction>
      </r:CrossIndustryInvoice>`);
    expect(textsOf(invoice, "BT-31")).toEqual(["DE123"]);
    expect(textsOf(invoice, "BT-32")).toEqual(["201/113"]);
    expect(textsOf(invoice, "BT-63")).toEqual(["DE456"]);
    expect(textsOf(invoice, "BT-92")).toEqual([]);
    expect(textsOf(invoice, "BT-99")).toEqual(["7"]);
  });
});

describe("the table of terms", () => {
  test("has every number once", () => {
    const ids = TERMS.map(({ id }) => id);
    expect(ids).toHaveLength(new Set(ids).size);
    // EN 16931 numbers its terms up to BT-165 without a BT-4, and its groups up to BG-32
    const numbers = [
      ...Array.from({ length: 165 }, (_, i) => `BT-${i + 1}`).filter((id) => id !== "BT-4"),
      ...Array.from({ length: 32 }, (_, i) => `BG-${i + 1}`),
    ];
    expect(ids.toSorted()).toEqual(numbers.toSorted());
  });

  test("names only conditions there are", () => {
    const names = TERMS.flatMap(({ ubl, cii }) => [...ubl, ...cii]).flatMap((place) => place.split("?")[1] ?? []);
    expect(new Set(names)).toEqual(new Set(CONDITIONS.keys()));
  });

  for (const sample of ["einvoice-ubl-simple.xml", "zugferd-en16931.xml", "zugferd-extended.xml"]) {
    test(`finds each element of ${sample} by the term it holds`, () => {
      const root = parseXml(readFileSync(`samples/${sample}`, "utf8").replace(/^<\?xml.*\?>/, ""));
      const invoice = Invoice.of(root);
      let found = 0;
      for (const element of root.querySelectorAll("*")) {
        const term = invoice?.termOf(element);
        if (!term) continue;
        found++;
        expect(invoice?.elementsOf(term.id)?.includes(element)).toBe(true);
      }
      expect(found).toBeGreaterThan(40);
    });
  }
});
