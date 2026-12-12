/**
 * The lines of the e-invoice: picked at random from the catalogue, with their amounts.
 *
 * @packageDocumentation
 */

import { divideRoundingHalfUp, quantity } from "../money"
import { Random } from "../random"
import { escapeXml } from "../xml-text"
import { type Article, CATALOGUE, type TaxCategory } from "./articles"
import { amount, taxCategory } from "./ubl"

/** One line of the e-invoice, with its amounts in cents. */
export interface InvoiceLine {
  /** The line's number, from 1. */
  readonly number: number
  /** The VAT category of the line. */
  readonly category: TaxCategory
  /** What is sold. */
  readonly article: Article
  /** The quantity in tenths, because hours can be 2.5 or 7.5. */
  readonly quantityTenths: number
  /** The quantity times the price. */
  readonly grossCents: number
  /** The discount, 10 % from 10 units on. */
  readonly allowanceCents: number
  /** The amount after the discount. */
  readonly netCents: number
  /** The line of the buyer's order it refers to. */
  readonly orderLine: number
  /** The buyer's cost centre it is booked to. */
  readonly costCentre: string
}

/**
 * Picks the lines of the e-invoice and computes their amounts.
 *
 * @param random - The source of random numbers.
 * @param count - How many lines.
 * @returns The lines.
 */
export function invoiceLines(random: Random, count: number): InvoiceLine[] {
  return Array.from({ length: count }, (_, i) => {
    const [category, articles] = random.weighted(
      CATALOGUE.map(([candidate, weight, items]) => [[candidate, items] as const, weight] as const),
    )
    const picked = random.pick(articles)
    const quantityTenths =
      picked.unit === "HUR" ? random.pick([25, 40, 75, 160]) : 10 * random.pick([1, 1, 2, 3, 5, 10, 12, 20])
    const grossCents = divideRoundingHalfUp(quantityTenths * picked.priceCents, 10)
    const allowanceCents = quantityTenths >= 100 ? divideRoundingHalfUp(grossCents, 10) : 0
    return {
      number: i + 1,
      category,
      article: picked,
      quantityTenths,
      grossCents,
      allowanceCents,
      netCents: grossCents - allowanceCents,
      orderLine: random.int(1, 60),
      costCentre: random.pick(["KST-4100", "KST-4200", "KST-7300"]),
    }
  })
}

/**
 * Writes one invoice line.
 *
 * @param line - The line.
 * @param random - The source of random numbers, for serial numbers.
 * @returns One item per tag.
 */
export function invoiceLineItems(line: InvoiceLine, random: Random): string[] {
  const { article: item } = line
  const items = ["<cac:InvoiceLine>", `<cbc:ID>${line.number}</cbc:ID>`]
  if (line.allowanceCents) items.push("<cbc:Note>Mengenrabatt 10 % ab 10 Einheiten</cbc:Note>")
  items.push(
    `<cbc:InvoicedQuantity unitCode="${item.unit}">${quantity(line.quantityTenths)}</cbc:InvoicedQuantity>`,
    amount("cbc:LineExtensionAmount", line.netCents),
    `<cbc:AccountingCost>${line.costCentre}</cbc:AccountingCost>`,
  )
  if (item.unit === "HUR" || item.unit === "MON") {
    items.push(
      "<cac:InvoicePeriod>",
      "<cbc:StartDate>2026-11-01</cbc:StartDate>",
      "<cbc:EndDate>2026-11-30</cbc:EndDate>",
      "</cac:InvoicePeriod>",
    )
  }
  items.push("<cac:OrderLineReference>", `<cbc:LineID>${line.orderLine}</cbc:LineID>`, "</cac:OrderLineReference>")
  if (line.allowanceCents) {
    items.push(
      "<cac:AllowanceCharge>",
      "<cbc:ChargeIndicator>false</cbc:ChargeIndicator>",
      "<cbc:AllowanceChargeReasonCode>95</cbc:AllowanceChargeReasonCode>",
      "<cbc:AllowanceChargeReason>Mengenrabatt</cbc:AllowanceChargeReason>",
      "<cbc:MultiplierFactorNumeric>10</cbc:MultiplierFactorNumeric>",
      amount("cbc:Amount", line.allowanceCents),
      amount("cbc:BaseAmount", line.grossCents),
      "</cac:AllowanceCharge>",
    )
  }
  items.push(
    ...itemItems(line, random),
    "<cac:Price>",
    amount("cbc:PriceAmount", item.priceCents),
    "</cac:Price>",
    "</cac:InvoiceLine>",
  )
  return items
}

/**
 * Writes the article of an invoice line: its name, its numbers, its VAT category and, for
 * hardware, its serial number and warranty.
 *
 * @param line - The line.
 * @param random - The source of random numbers, for serial numbers.
 * @returns One item per tag.
 */
function itemItems(line: InvoiceLine, random: Random): string[] {
  const { article: item } = line
  const items = [
    "<cac:Item>",
    `<cbc:Name>${escapeXml(item.name)}</cbc:Name>`,
    "<cac:SellersItemIdentification>",
    `<cbc:ID>${item.sku}</cbc:ID>`,
    "</cac:SellersItemIdentification>",
  ]
  if (item.gtin) {
    items.push(
      "<cac:StandardItemIdentification>",
      `<cbc:ID schemeID="0160">${item.gtin}</cbc:ID>`,
      "</cac:StandardItemIdentification>",
    )
  }
  items.push(
    "<cac:CommodityClassification>",
    `<cbc:ItemClassificationCode listID="TST" listVersionID="UNSPSC 26.0801">${item.unspsc}</cbc:ItemClassificationCode>`,
    "</cac:CommodityClassification>",
    ...taxCategory("ClassifiedTaxCategory", line.category, false),
  )
  if (item.sku.startsWith("HW-")) {
    items.push(
      "<cac:AdditionalItemProperty>",
      "<cbc:Name>Seriennummer</cbc:Name>",
      `<cbc:Value>SN-${random.int(10_000_000, 99_999_999)}</cbc:Value>`,
      "</cac:AdditionalItemProperty>",
      "<cac:AdditionalItemProperty>",
      "<cbc:Name>Garantie</cbc:Name>",
      "<cbc:Value>36 Monate</cbc:Value>",
      "</cac:AdditionalItemProperty>",
    )
  }
  items.push("</cac:Item>")
  return items
}
