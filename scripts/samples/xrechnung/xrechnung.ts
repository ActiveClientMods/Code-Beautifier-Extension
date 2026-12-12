/**
 * The large e-invoice: XRechnung 3.0 in UBL 2.1 syntax.
 *
 * @packageDocumentation
 */
import { divideRoundingHalfUp, money, quantity } from "../money"
import { Random } from "../random"
import { indentByTags } from "../xml-text"
import { CATALOGUE, STANDARD, type TaxCategory } from "./articles"
import { type InvoiceLine, invoiceLineItems, invoiceLines } from "./invoice-lines"
import { pdfDocument } from "./pdf"
import { amount, type Party, partyItems, taxCategory } from "./ubl"

/** The allowance on the whole invoice, in cents. */
const ALLOWANCE_CENTS = 25_000
/** The charge for freight, in cents. */
const CHARGE_CENTS = 4990
/** The deposit already paid, in cents. */
const PREPAID_CENTS = 500_000
/** How many lines the PDF copy of the invoice lists. */
const SHOWN_LINES = 40

/** The seller. */
const SELLER: Party = {
  endpoint: "rechnung@nordlicht.example",
  name: "Nordlicht Software",
  street: "Hafenstraße 12",
  city: "Hamburg",
  postalZone: "20457",
  vatId: "DE123456789",
  legalName: "Nordlicht Software GmbH",
  contact: ["Lena Vogt", "+49 40 1234567", "l.vogt@nordlicht.example"],
}

/** The buyer. */
const BUYER: Party = {
  endpoint: "eingangsrechnung@stadtwerke-beispiel.example",
  name: "Stadtwerke Beispielstadt",
  street: "Am Wasserturm 3",
  city: "Beispielstadt",
  postalZone: "12345",
  vatId: "DE811234567",
  legalName: "Stadtwerke Beispielstadt GmbH",
  contact: ["Zentrale Rechnungsprüfung", "+49 30 9876543", "kreditoren@stadtwerke-beispiel.example"],
}

/** The amounts of the whole invoice, in cents. */
interface Totals {
  /** The sum of the lines. */
  readonly lineTotal: number
  /** The sum of the lines, less the allowance and plus the charge of the whole invoice. */
  readonly taxExclusive: number
  /** The VAT of all categories. */
  readonly taxTotal: number
  /** The amount with VAT. */
  readonly taxInclusive: number
  /** The amount each VAT category taxes, and its tax. */
  readonly subtotals: readonly (readonly [category: TaxCategory, taxableCents: number, taxCents: number])[]
}

/**
 * Creates the large e-invoice: XRechnung 3.0 in UBL 2.1 syntax. All amounts are computed,
 * so the totals add up the way EN 16931 requires.
 *
 * @param lineCount - How many invoice lines.
 * @returns The text of the file.
 */
export function xrechnungSample(lineCount = 150): string {
  const random = new Random(2026)
  const lines = invoiceLines(random, lineCount)
  const totals = totalsOf(lines)
  const timesheet = timesheetCsv(random)
  return indentByTags([
    ...headerItems(lineCount),
    ...referenceItems(timesheet, invoiceCopy(lines, totals)),
    ...partyItemsOfInvoice(),
    ...paymentItems(),
    ...allowanceItems(),
    ...totalItems(totals),
    ...lines.flatMap((line) => invoiceLineItems(line, random)),
    "</ubl:Invoice>",
  ])
}

/**
 * Adds up the lines, the allowance and the charge, and the VAT of each category.
 *
 * @param lines - The lines.
 * @returns The amounts of the whole invoice.
 */
function totalsOf(lines: readonly InvoiceLine[]): Totals {
  const subtotals: [category: TaxCategory, taxableCents: number, taxCents: number][] = []
  for (const [category] of CATALOGUE) {
    let taxable = lines.filter((line) => line.category === category).reduce((sum, line) => sum + line.netCents, 0)
    if (category === STANDARD) taxable += CHARGE_CENTS - ALLOWANCE_CENTS
    if (taxable) subtotals.push([category, taxable, divideRoundingHalfUp(taxable * category.percent, 100)])
  }
  const lineTotal = lines.reduce((sum, line) => sum + line.netCents, 0)
  const taxExclusive = lineTotal - ALLOWANCE_CENTS + CHARGE_CENTS
  const taxTotal = subtotals.reduce((sum, [, , tax]) => sum + tax, 0)
  return { lineTotal, taxExclusive, taxTotal, taxInclusive: taxExclusive + taxTotal, subtotals }
}

/**
 * Writes the timesheet the invoice carries, a CSV file.
 *
 * @param random - The source of random numbers.
 * @returns The file in Base64.
 */
function timesheetCsv(random: Random): string {
  let csv = "Datum;Mitarbeiter;Stunden;Taetigkeit\n"
  for (let day = 3; day < 29; day++) {
    const person = random.pick(["A. Weber", "J. Novak", "S. Yilmaz"])
    const hours = random.pick(["4,0", "7,5", "8,0"])
    const task = random.pick(["Schnittstelle UBL-Export", "Code-Review", "Testdaten XRechnung", "Deployment"])
    csv += `2026-11-${String(day).padStart(2, "0")};${person};${hours};${task}\n`
  }
  return Buffer.from(csv, "utf8").toString("base64")
}

/**
 * Writes the PDF copy of the invoice the invoice carries.
 *
 * @param lines - The lines of the invoice, of which the first ones are listed.
 * @param totals - The amounts of the whole invoice.
 * @returns The file in Base64.
 */
function invoiceCopy(lines: readonly InvoiceLine[], totals: Totals): string {
  return pdfDocument([
    "Rechnung 2026-RE-118734",
    "Nordlicht Software GmbH · Hafenstraße 12 · 20457 Hamburg",
    "an Stadtwerke Beispielstadt",
    "Rechnungsdatum 2026-12-04 · fällig 2027-01-03",
    "",
    "Pos.  Menge  Artikel  Netto EUR",
    ...lines
      .slice(0, SHOWN_LINES)
      .map(
        (line) =>
          `${line.number}  ${quantity(line.quantityTenths).replace(".", ",")}  ${line.article.name}  ${money(line.netCents)}`,
      ),
    `... und ${lines.length - SHOWN_LINES} weitere Positionen`,
    "",
    `Summe netto ${money(totals.taxExclusive)} EUR`,
    `Umsatzsteuer ${money(totals.taxTotal)} EUR`,
    `Gesamtbetrag ${money(totals.taxInclusive)} EUR`,
    `Bereits gezahlt ${money(PREPAID_CENTS)} EUR`,
    `Zahlbetrag ${money(totals.taxInclusive - PREPAID_CENTS)} EUR`,
    "",
    "Diese PDF-Datei ist eine Kopie zur Ansicht. Maßgeblich ist die XML-Rechnung.",
  ]).toString("base64")

}

/**
 * Writes the start of the invoice: a comment about the sample, its numbers, dates, notes and references.
 *
 * @param lineCount - How many invoice lines it has.
 * @returns One item per tag.
 */
function headerItems(lineCount: number): string[] {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    "<!--",
    `  Large e-invoice: XRechnung 3.0 (the German EN 16931 profile) in UBL 2.1 syntax, ${lineCount} lines.`,
    "  Three VAT categories (19 %, 7 % and exempt), line and document level allowances,",
    "  a freight charge, a deposit already paid, a Skonto payment term in XRechnung",
    "  syntax, an embedded CSV timesheet and a PDF copy of the invoice. Generated by",
    "  scripts/generate-samples.ts,",
    "  so all totals add up. All names, numbers and bank details are made up.",
    "-->",
    `<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
             xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
             xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">`,
    "<cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>",
    "<cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>",
    "<cbc:ID>2026-RE-118734</cbc:ID>",
    "<cbc:IssueDate>2026-12-04</cbc:IssueDate>",
    "<cbc:DueDate>2027-01-03</cbc:DueDate>",
    "<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>",
    "<cbc:Note>#AAI#Leistungszeitraum November 2026 gemäß Rahmenvertrag RV-2025-17.</cbc:Note>",
    "<cbc:Note>#REG#Nordlicht Software GmbH · Amtsgericht Hamburg HRB 123456 · Geschäftsführung: L. Vogt</cbc:Note>",
    "<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>",
    "<cbc:BuyerReference>04011000-12345-34</cbc:BuyerReference>",
    "<cac:InvoicePeriod>",
    "<cbc:StartDate>2026-11-01</cbc:StartDate>",
    "<cbc:EndDate>2026-11-30</cbc:EndDate>",
    "</cac:InvoicePeriod>",
    "<cac:OrderReference>",
    "<cbc:ID>BEST-2026-0815</cbc:ID>",
    "</cac:OrderReference>",
    "<cac:ContractDocumentReference>",
    "<cbc:ID>RV-2025-17</cbc:ID>",
    "</cac:ContractDocumentReference>",
  ]
}

/**
 * Writes the references to other documents: the timesheet and the PDF copy the invoice carries, and the project.
 *
 * @param timesheet - The timesheet in Base64.
 * @param copy - The PDF copy in Base64.
 * @returns One item per tag.
 */
function referenceItems(timesheet: string, copy: string): string[] {
  return [
    "<cac:AdditionalDocumentReference>",
    "<cbc:ID>Stundennachweis-2026-11</cbc:ID>",
    "<cbc:DocumentDescription>Stundennachweis November 2026 (CSV)</cbc:DocumentDescription>",
    "<cac:Attachment>",
    `<cbc:EmbeddedDocumentBinaryObject mimeCode="text/csv" filename="stundennachweis-2026-11.csv">${timesheet}</cbc:EmbeddedDocumentBinaryObject>`,
    "</cac:Attachment>",
    "</cac:AdditionalDocumentReference>",
    "<cac:AdditionalDocumentReference>",
    "<cbc:ID>Rechnungskopie-2026-RE-118734</cbc:ID>",
    "<cbc:DocumentDescription>Rechnung als PDF, nur zur Ansicht</cbc:DocumentDescription>",
    "<cac:Attachment>",
    `<cbc:EmbeddedDocumentBinaryObject mimeCode="application/pdf" filename="rechnung-2026-RE-118734.pdf">${copy}</cbc:EmbeddedDocumentBinaryObject>`,
    "</cac:Attachment>",
    "</cac:AdditionalDocumentReference>",
    "<cac:ProjectReference>",
    "<cbc:ID>PRJ-EINV-MIGRATION</cbc:ID>",
    "</cac:ProjectReference>",
  ]
}

/**
 * Writes the seller, the buyer and where the goods went.
 *
 * @returns One item per tag.
 */
function partyItemsOfInvoice(): string[] {
  return [
    "<cac:AccountingSupplierParty>",
    ...partyItems(SELLER),
    "</cac:AccountingSupplierParty>",
    "<cac:AccountingCustomerParty>",
    ...partyItems(BUYER),
    "</cac:AccountingCustomerParty>",
    "<cac:Delivery>",
    "<cbc:ActualDeliveryDate>2026-11-28</cbc:ActualDeliveryDate>",
    "<cac:DeliveryLocation>",
    "<cac:Address>",
    "<cbc:StreetName>Am Wasserturm 3, Gebäude C, Wareneingang</cbc:StreetName>",
    "<cbc:CityName>Beispielstadt</cbc:CityName>",
    "<cbc:PostalZone>12345</cbc:PostalZone>",
    "<cac:Country>",
    "<cbc:IdentificationCode>DE</cbc:IdentificationCode>",
    "</cac:Country>",
    "</cac:Address>",
    "</cac:DeliveryLocation>",
    "</cac:Delivery>",
  ]
}

/**
 * Writes how the invoice is paid: by SEPA transfer, with a Skonto term in XRechnung syntax.
 *
 * @returns One item per tag.
 */
function paymentItems(): string[] {
  return [
    "<cac:PaymentMeans>",
    '<cbc:PaymentMeansCode name="SEPA-Überweisung">58</cbc:PaymentMeansCode>',
    "<cbc:PaymentID>2026-RE-118734</cbc:PaymentID>",
    "<cac:PayeeFinancialAccount>",
    "<cbc:ID>DE89370400440532013000</cbc:ID>",
    "<cbc:Name>Nordlicht Software GmbH</cbc:Name>",
    "<cac:FinancialInstitutionBranch>",
    "<cbc:ID>COBADEFFXXX</cbc:ID>",
    "</cac:FinancialInstitutionBranch>",
    "</cac:PayeeFinancialAccount>",
    "</cac:PaymentMeans>",
    "<cac:PaymentTerms>",
    "<cbc:Note>Zahlbar innerhalb von 30 Tagen ohne Abzug, bei Zahlung innerhalb von 14 Tagen 2 % Skonto.\n" +
      "#SKONTO#TAGE=14#PROZENT=2.00#\n</cbc:Note>",
    "</cac:PaymentTerms>",
  ]
}

/**
 * Writes the allowance and the charge on the whole invoice.
 *
 * @returns One item per tag.
 */
function allowanceItems(): string[] {
  return [
    "<cac:AllowanceCharge>",
    "<cbc:ChargeIndicator>false</cbc:ChargeIndicator>",
    "<cbc:AllowanceChargeReasonCode>95</cbc:AllowanceChargeReasonCode>",
    "<cbc:AllowanceChargeReason>Treuerabatt Rahmenvertrag</cbc:AllowanceChargeReason>",
    amount("cbc:Amount", ALLOWANCE_CENTS),
    ...taxCategory("TaxCategory", STANDARD),
    "</cac:AllowanceCharge>",
    "<cac:AllowanceCharge>",
    "<cbc:ChargeIndicator>true</cbc:ChargeIndicator>",
    "<cbc:AllowanceChargeReasonCode>FC</cbc:AllowanceChargeReasonCode>",
    "<cbc:AllowanceChargeReason>Versand und Verpackung</cbc:AllowanceChargeReason>",
    amount("cbc:Amount", CHARGE_CENTS),
    ...taxCategory("TaxCategory", STANDARD),
    "</cac:AllowanceCharge>",
  ]
}

/**
 * Writes the VAT of each category and the totals of the invoice.
 *
 * @param totals - The amounts of the whole invoice.
 * @returns One item per tag.
 */
function totalItems(totals: Totals): string[] {
  return [
    "<cac:TaxTotal>",
    amount("cbc:TaxAmount", totals.taxTotal),
    ...totals.subtotals.flatMap(([category, taxable, tax]) => [
      "<cac:TaxSubtotal>",
      amount("cbc:TaxableAmount", taxable),
      amount("cbc:TaxAmount", tax),
      ...taxCategory("TaxCategory", category),
      "</cac:TaxSubtotal>",
    ]),
    "</cac:TaxTotal>",
    "<cac:LegalMonetaryTotal>",
    amount("cbc:LineExtensionAmount", totals.lineTotal),
    amount("cbc:TaxExclusiveAmount", totals.taxExclusive),
    amount("cbc:TaxInclusiveAmount", totals.taxInclusive),
    amount("cbc:AllowanceTotalAmount", ALLOWANCE_CENTS),
    amount("cbc:ChargeTotalAmount", CHARGE_CENTS),
    amount("cbc:PrepaidAmount", PREPAID_CENTS),
    amount("cbc:PayableAmount", totals.taxInclusive - PREPAID_CENTS),
    "</cac:LegalMonetaryTotal>",
  ]
}
