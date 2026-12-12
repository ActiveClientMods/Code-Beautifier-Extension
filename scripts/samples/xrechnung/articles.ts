/**
 * What the seller of the e-invoice sells, by VAT category.
 *
 * @packageDocumentation
 */

/** A VAT category: its code and its rate in percent. */
export interface TaxCategory {
  /** The code: `S` for the standard rate, `E` for exempt from tax. */
  readonly id: "S" | "E"
  /** The rate, in percent. */
  readonly percent: number
}

/** Something the seller sells. */
export interface Article {
  /** The seller's article number. */
  readonly sku: string
  /** What it is called. */
  readonly name: string
  /** The UN/ECE unit code. */
  readonly unit: string
  /** The net price per unit, in cents. */
  readonly priceCents: number
  /** The GTIN, if the article has one. */
  readonly gtin: string | null
  /** The UNSPSC commodity code. */
  readonly unspsc: string
}

/** The standard rate of VAT in Germany. */
export const STANDARD: TaxCategory = { id: "S", percent: 19 }
/** The reduced rate of VAT, as for books and food. */
const REDUCED: TaxCategory = { id: "S", percent: 7 }
/** No VAT, as for vocational training. */
const EXEMPT: TaxCategory = { id: "E", percent: 0 }
/** Why the exempt articles carry no VAT. */
export const EXEMPTION_REASON = "Steuerfrei nach § 4 Nr. 21 UStG (berufliche Bildung)"

/**
 * Creates an article of the catalogue.
 *
 * @param sku - The seller's article number.
 * @param name - The name.
 * @param unit - The UN/ECE unit code.
 * @param price - The net price per unit, such as `1249.00`.
 * @param gtin - The GTIN, if the article has one.
 * @param unspsc - The UNSPSC commodity code.
 * @returns The article.
 */
function article(sku: string, name: string, unit: string, price: string, gtin: string | null, unspsc: string): Article {
  return { sku, name, unit, priceCents: Math.round(Number(price) * 100), gtin, unspsc }
}

/** What the seller sells, by VAT category, with how often each category is picked. */
export const CATALOGUE: readonly (readonly [category: TaxCategory, weight: number, articles: readonly Article[]])[] = [
  [
    STANDARD,
    70,
    [
      article("HW-NB14", "Notebook 14 Zoll, 32 GB RAM", "C62", "1249.00", "4012345000108", "43211503"),
      article("HW-DOCK", "USB-C Dockingstation", "C62", "189.90", "4012345000115", "43211602"),
      article("HW-MON27", "Monitor 27 Zoll, höhenverstellbar", "C62", "329.00", "4012345000122", "43211902"),
      article("OF-PAPER", "Kopierpapier A4, 80 g/m², 500 Blatt", "PK", "5.49", "4012345000139", "14111507"),
      article("OF-TONER", "Toner schwarz, 3.000 Seiten", "C62", "74.90", "4012345000146", "44103103"),
      article("SRV-DEV", "Softwareentwicklung (Stundensatz)", "HUR", "115.00", null, "81111500"),
      article("SRV-OPS", "Betrieb & Monitoring (Pauschale)", "MON", "890.00", null, "81112200"),
    ],
  ],
  [
    REDUCED,
    22,
    [
      article("BK-XML", 'Fachbuch "XML in der Praxis", 4. Auflage', "C62", "49.90", "9783000000016", "55101509"),
      article("BK-UBL", "Handbuch E-Rechnung mit UBL und CII", "C62", "39.00", "9783000000023", "55101509"),
      article("FD-COFFEE", "Kaffeebohnen, Bio, 1 kg", "KGM", "18.90", "4012345000153", "50201706"),
    ],
  ],
  [EXEMPT, 8, [article("TR-XR", "Schulung XRechnung für die Buchhaltung (1 Tag)", "DAY", "640.00", null, "86101700")]],
]
