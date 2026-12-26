/**
 * A PDF with an e-invoice embedded in it, as ZUGFeRD and Factur-X do.
 *
 * @packageDocumentation
 */
import { readFileSync } from "node:fs"
import { pdfDocument } from "./pdf"

/**
 * Writes a one-page PDF that carries the sample `zugferd-en16931.xml`.
 *
 * @remarks
 * A real ZUGFeRD invoice is also a PDF/A-3 file, which needs embedded fonts, a colour profile
 * and metadata. This one is only meant for trying out how the invoice is found.
 *
 * @returns The bytes of the file.
 */
export function zugferdPdfSample(): Buffer {
  const xml = readFileSync("samples/zugferd-en16931.xml")
  const text = xml.toString("utf8")
  const amount = (name: string): string => new RegExp(`<ram:${name}[^>]*>([^<]*)<`).exec(text)?.[1] ?? ""
  const number = /<rsm:ExchangedDocument>\s*<ram:ID>([^<]*)</.exec(text)?.[1] ?? ""
  const lines = [
    `Invoice ${number}`,
    "",
    `Total without VAT: ${amount("TaxBasisTotalAmount")} EUR`,
    `Total with VAT: ${amount("GrandTotalAmount")} EUR`,
    `Amount due: ${amount("DuePayableAmount")} EUR`,
    "",
    "The invoice is embedded in this PDF as factur-x.xml.",
    "All names, numbers and bank details are made up.",
  ]
  return pdfDocument(lines, xml)
}
