/**
 * Writes the samples that are awkward to write by hand: files in other encodings, deep
 * nesting, the large catalogue, the large e-invoice and the empty file.
 *
 * @remarks
 * Random content comes from seeded generators, so every run writes the same bytes. Money is
 * counted in whole cents, so the totals of the e-invoice add up exactly. Run it with
 * `bun run samples`, or with `bun scripts/generate-samples.ts <folder>` to write elsewhere.
 *
 * @packageDocumentation
 */
import { mkdirSync } from "node:fs"
import path from "node:path"

const OUT_DIR = process.argv[2] ?? "samples"

/** A seeded source of random numbers (mulberry32), so generated files never change by accident. */
class Random {
  #state: number

  /**
   * Creates a generator.
   *
   * @param seed - Where the sequence starts.
   */
  constructor(seed: number) {
    this.#state = seed >>> 0
  }

  /**
   * Returns the next number.
   *
   * @returns A number from 0 up to, but not including, 1.
   */
  next(): number {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0
    let t = this.#state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }

  /**
   * Returns a whole number in a range.
   *
   * @param min - The smallest possible number.
   * @param max - The largest possible number.
   * @returns A number from `min` to `max`, both included.
   */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1))
  }

  /**
   * Returns one of the items, each as likely as the others.
   *
   * @typeParam T - The type of the items.
   * @param items - The items to pick from.
   * @returns The item.
   * @throws When there are no items.
   */
  pick<T>(items: readonly T[]): T {
    const item = items[this.int(0, items.length - 1)]
    if (item === undefined) throw new Error("Nothing to pick from")
    return item
  }

  /**
   * Returns one of the items, picked by weight.
   *
   * @typeParam T - The type of the items.
   * @param items - The items with their weights.
   * @returns The item.
   * @throws When there are no items.
   */
  weighted<T>(items: readonly (readonly [item: T, weight: number])[]): T {
    let rest = this.next() * items.reduce((sum, [, weight]) => sum + weight, 0)
    for (const [item, weight] of items) {
      rest -= weight
      if (rest < 0) return item
    }
    const last = items.at(-1)
    if (!last) throw new Error("Nothing to pick from")
    return last[0]
  }

  /**
   * Returns true with the given probability.
   *
   * @param probability - From 0 (never) to 1 (always).
   * @returns Whether it happened.
   */
  chance(probability: number): boolean {
    return this.next() < probability
  }
}

/**
 * Escapes text for element content.
 *
 * @param text - The text.
 * @returns The text with `&`, `<` and `>` escaped.
 */
function escapeXml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

/**
 * Encodes text as ISO-8859-1. Characters outside it become character references.
 *
 * @param text - The text.
 * @returns The bytes.
 */
function encodeLatin1(text: string): Uint8Array {
  let encoded = ""
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    encoded += code < 256 ? char : `&#${code};`
  }
  return Uint8Array.from(encoded, (char) => char.charCodeAt(0))
}

/**
 * Divides whole numbers and rounds half up, as invoices do.
 *
 * @param numerator - A number of zero or more.
 * @param denominator - A number of more than zero.
 * @returns The rounded quotient.
 */
function divideRoundingHalfUp(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator))
}

/**
 * Writes an amount of money.
 *
 * @param cents - The amount in cents.
 * @returns For example `1249.00`.
 */
function money(cents: number): string {
  const sign = cents < 0 ? "-" : ""
  const absolute = Math.abs(cents)
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`
}

/**
 * Writes a one-page PDF with lines of text in Helvetica, with a correct cross-reference table.
 *
 * @param lines - The lines, top to bottom. Only Latin-1 characters.
 * @returns The bytes of the file.
 */
function pdfDocument(lines: readonly string[]): Buffer {
  const escape = (line: string): string => line.replace(/[\\()]/g, (char) => `\\${char}`)
  const content = ["BT", "/F1 10 Tf", "14 TL", "56 800 Td", ...lines.map((line) => `(${escape(line)}) '`), "ET"]
  const stream = content.join("\n")
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ]
  // Latin-1 has one byte per character, so string lengths are the byte offsets the table needs.
  let file = "%PDF-1.4\n"
  const offsets: number[] = []
  objects.forEach((object, index) => {
    offsets.push(file.length)
    file += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = file.length
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) file += `${String(offset).padStart(10, "0")} 00000 n \n`
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(file, "latin1")
}

/**
 * Indents a list with one tag per item by how many elements are open.
 *
 * @param items - Opening tags, closing tags, elements on one line and comment lines.
 * @returns The lines, joined and ending with a line break.
 */
function indentByTags(items: readonly string[]): string {
  const lines: string[] = []
  let depth = 0
  for (const item of items) {
    if (item.startsWith("</")) depth--
    lines.push("  ".repeat(depth) + item)
    const opens = item.startsWith("<") && !/^<[/?!]/.test(item) && !item.endsWith("/>") && !item.includes("</")
    if (opens) depth++
  }
  return lines.join("\n") + "\n"
}

/**
 * Creates the address book saved as ISO-8859-1.
 *
 * @returns The bytes of the file.
 */
function latin1Sample(): Uint8Array {
  return encodeLatin1(`<?xml version="1.0" encoding="ISO-8859-1"?>
<!-- Saved as ISO-8859-1 (Latin-1), not UTF-8: the bytes for ä, ß, é, ñ, ©, ½ are
     single bytes here. Edge decodes them using the encoding in the declaration. -->
<adressbuch land="Österreich">
  <eintrag id="1">
    <name>Jürgen Weiß</name>
    <straße>Mariahilfer Straße 1½</straße>
    <ort plz="1060">Wien</ort>
    <notiz>Café-Besitzer · Größe: 1,85 m · «Grüß Gott» · © 2026</notiz>
  </eintrag>
  <eintrag id="2">
    <name>José Núñez</name>
    <ort plz="28013">Madrid</ort>
    <notiz>¿Señor? ¡Sí! Preis: 15 £ / 17 € (&#8364; is not in Latin-1, so it is a character reference)</notiz>
  </eintrag>
</adressbuch>
`)
}

/**
 * Creates the strings file saved as UTF-16 little-endian with a byte order mark.
 *
 * @returns The bytes of the file.
 */
function utf16Sample(): Uint8Array {
  const text = `<?xml version="1.0" encoding="UTF-16"?>
<!-- Saved as UTF-16 little-endian with a byte order mark (as some Windows tools do). -->
<strings xml:lang="mul">
  <string key="greeting.de">Grüße aus Köln</string>
  <string key="greeting.el">Χαιρετισμούς από την Αθήνα</string>
  <string key="greeting.ru">Привет из Москвы</string>
  <string key="greeting.hi">नमस्ते दिल्ली से</string>
  <string key="greeting.zh">来自北京的问候</string>
  <string key="emoji">Astral plane: 𝄞 𝔘𝔫𝔦𝔠𝔬𝔡𝔢 🎉</string>
</strings>
`
  return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")])
}

/**
 * Creates the file with 40 levels of nesting.
 *
 * @returns The text of the file.
 */
function deepNestingSample(): string {
  const depth = 40
  const lines = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- ${depth} levels of nesting. Try folding to a depth with the buttons 1 to 5, and Alt+click on an arrow. -->`,
  ]
  for (let i = 0; i < depth; i++) {
    const marker = i === depth / 2 ? ` marker="halfway"` : ""
    lines.push(`${"  ".repeat(i)}<level${i + 1} level="${i + 1}"${marker}>`)
    if (i % 7 === 3) lines.push(`${"  ".repeat(i + 1)}<sibling note="leaf next to level ${i + 2}"/>`)
  }
  lines.push(`${"  ".repeat(depth)}<bottom>You found the bottom.</bottom>`)
  for (let i = depth - 1; i >= 0; i--) lines.push(`${"  ".repeat(i)}</level${i + 1}>`)
  return lines.join("\n") + "\n"
}

const WORDS = (
  "alpha bravo charlie delta echo foxtrot golf hotel india juliett kilo lima mike november oscar papa quebec " +
  "romeo sierra tango uniform victor whiskey xray yankee zulu"
).split(" ")
const CATEGORIES = ["Books", "Garden", "Kitchen", "Toys", "Tools", "Music", "Office", "Sports"]

/**
 * Creates the catalogue of 3,500 products, about 24,000 elements.
 *
 * @returns The text of the file.
 */
function largeCatalogSample(): string {
  const random = new Random(42)
  const words = (min: number, max: number): string[] =>
    Array.from({ length: random.int(min, max) }, () => random.pick(WORDS))
  const count = 3500
  const lines = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- Generated catalogue: ${count} products, about 24,000 elements (~1 MB).`,
    `     Opens partly folded to stay fast. "Expand all" draws everything. -->`,
    `<catalog xmlns="urn:example:catalog" generated="2026-12-04T00:00:00Z" count="${count}">`,
  ]
  for (let i = 1; i <= count; i++) {
    const name = words(2, 4)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
    const id = `P${String(i).padStart(5, "0")}`
    lines.push(
      `  <product id="${id}" category="${random.pick(CATEGORIES)}" active="${String(random.chance(0.9))}">`,
      `    <name>${name}</name>`,
      `    <price currency="EUR">${money(random.int(100, 99_999))}</price>`,
      `    <stock warehouse="W${random.int(1, 5)}">${random.int(0, 500)}</stock>`,
    )
    if (random.chance(0.5)) {
      lines.push(
        `    <tags>${words(1, 4)
          .map((tag) => `<tag>${tag}</tag>`)
          .join("")}</tags>`,
      )
    }
    if (random.chance(0.2)) lines.push(`    <description>${words(8, 30).join(" ")} &amp; more.</description>`)
    if (random.chance(0.05)) lines.push(`    <!-- reviewed by team ${random.pick(WORDS)} -->`)
    const size = (): number => random.int(10, 900)
    lines.push(`    <dimensions w="${size()}" h="${size()}" d="${size()}" unit="mm"/>`, `  </product>`)
  }
  lines.push("</catalog>")
  return lines.join("\n") + "\n"
}

/** A VAT category: its code and its rate in percent. */
interface TaxCategory {
  readonly id: "S" | "E"
  readonly percent: number
}

/** Something the seller sells. */
interface Article {
  readonly sku: string
  readonly name: string
  readonly unit: string
  readonly priceCents: number
  readonly gtin: string | null
  readonly unspsc: string
}

/** One line of the e-invoice, with its amounts in cents. */
interface InvoiceLine {
  readonly number: number
  readonly category: TaxCategory
  readonly article: Article
  /** The quantity in tenths, because hours can be 2.5 or 7.5. */
  readonly quantityTenths: number
  readonly grossCents: number
  readonly allowanceCents: number
  readonly netCents: number
  readonly orderLine: number
  readonly costCentre: string
}

const STANDARD: TaxCategory = { id: "S", percent: 19 }
const REDUCED: TaxCategory = { id: "S", percent: 7 }
const EXEMPT: TaxCategory = { id: "E", percent: 0 }
const EXEMPTION_REASON = "Steuerfrei nach § 4 Nr. 21 UStG (berufliche Bildung)"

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
const CATALOGUE: readonly (readonly [category: TaxCategory, weight: number, articles: readonly Article[]])[] = [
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

/**
 * Writes an amount element with the currency.
 *
 * @param tag - The tag name, such as `cbc:Amount`.
 * @param cents - The amount in cents.
 * @returns The element on one line.
 */
function amount(tag: string, cents: number): string {
  return `<${tag} currencyID="EUR">${money(cents)}</${tag}>`
}

/**
 * Writes a quantity given in tenths.
 *
 * @param tenths - The quantity in tenths.
 * @returns For example `2.5` or `10`.
 */
function quantity(tenths: number): string {
  return tenths % 10 === 0 ? String(tenths / 10) : `${Math.floor(tenths / 10)}.${tenths % 10}`
}

/**
 * Writes a VAT category element.
 *
 * @param tag - `TaxCategory` or `ClassifiedTaxCategory`.
 * @param category - The category.
 * @param withReason - Whether an exempt category names the reason.
 * @returns One item per tag.
 */
function taxCategory(tag: string, { id, percent }: TaxCategory, withReason = true): string[] {
  const reason =
    id === "E" && withReason
      ? [
          "<cbc:TaxExemptionReasonCode>VATEX-EU-132-1I</cbc:TaxExemptionReasonCode>",
          `<cbc:TaxExemptionReason>${escapeXml(EXEMPTION_REASON)}</cbc:TaxExemptionReason>`,
        ]
      : []
  return [
    `<cac:${tag}>`,
    `<cbc:ID>${id}</cbc:ID>`,
    `<cbc:Percent>${percent}</cbc:Percent>`,
    ...reason,
    "<cac:TaxScheme>",
    "<cbc:ID>VAT</cbc:ID>",
    "</cac:TaxScheme>",
    `</cac:${tag}>`,
  ]
}

/** A seller or a buyer. */
interface Party {
  readonly endpoint: string
  readonly name: string
  readonly street: string
  readonly city: string
  readonly postalZone: string
  readonly vatId: string
  readonly legalName: string
  readonly contact: readonly [name: string, telephone: string, email: string]
}

/**
 * Writes a party element.
 *
 * @param party - The seller or the buyer.
 * @returns One item per tag.
 */
function partyItems(party: Party): string[] {
  const [contactName, telephone, email] = party.contact
  return [
    "<cac:Party>",
    `<cbc:EndpointID schemeID="EM">${party.endpoint}</cbc:EndpointID>`,
    "<cac:PartyName>",
    `<cbc:Name>${escapeXml(party.name)}</cbc:Name>`,
    "</cac:PartyName>",
    "<cac:PostalAddress>",
    `<cbc:StreetName>${party.street}</cbc:StreetName>`,
    `<cbc:CityName>${party.city}</cbc:CityName>`,
    `<cbc:PostalZone>${party.postalZone}</cbc:PostalZone>`,
    "<cac:Country>",
    "<cbc:IdentificationCode>DE</cbc:IdentificationCode>",
    "</cac:Country>",
    "</cac:PostalAddress>",
    "<cac:PartyTaxScheme>",
    `<cbc:CompanyID>${party.vatId}</cbc:CompanyID>`,
    "<cac:TaxScheme>",
    "<cbc:ID>VAT</cbc:ID>",
    "</cac:TaxScheme>",
    "</cac:PartyTaxScheme>",
    "<cac:PartyLegalEntity>",
    `<cbc:RegistrationName>${escapeXml(party.legalName)}</cbc:RegistrationName>`,
    "</cac:PartyLegalEntity>",
    "<cac:Contact>",
    `<cbc:Name>${contactName}</cbc:Name>`,
    `<cbc:Telephone>${telephone}</cbc:Telephone>`,
    `<cbc:ElectronicMail>${email}</cbc:ElectronicMail>`,
    "</cac:Contact>",
    "</cac:Party>",
  ]
}

/**
 * Picks the lines of the e-invoice and computes their amounts.
 *
 * @param random - The source of random numbers.
 * @param count - How many lines.
 * @returns The lines.
 */
function invoiceLines(random: Random, count: number): InvoiceLine[] {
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
function invoiceLineItems(line: InvoiceLine, random: Random): string[] {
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
    "<cac:Item>",
    `<cbc:Name>${escapeXml(item.name)}</cbc:Name>`,
    "<cac:SellersItemIdentification>",
    `<cbc:ID>${item.sku}</cbc:ID>`,
    "</cac:SellersItemIdentification>",
  )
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
  items.push(
    "</cac:Item>",
    "<cac:Price>",
    amount("cbc:PriceAmount", item.priceCents),
    "</cac:Price>",
    "</cac:InvoiceLine>",
  )
  return items
}

/**
 * Creates the large e-invoice: XRechnung 3.0 in UBL 2.1 syntax. All amounts are computed,
 * so the totals add up the way EN 16931 requires.
 *
 * @param lineCount - How many invoice lines.
 * @returns The text of the file.
 */
function xrechnungSample(lineCount = 150): string {
  const random = new Random(2026)
  const lines = invoiceLines(random, lineCount)

  const allowanceCents = 25_000
  const chargeCents = 4990
  const prepaidCents = 500_000

  const subtotals: [category: TaxCategory, taxableCents: number, taxCents: number][] = []
  for (const [category] of CATALOGUE) {
    let taxable = lines.filter((line) => line.category === category).reduce((sum, line) => sum + line.netCents, 0)
    if (category === STANDARD) taxable += chargeCents - allowanceCents
    if (taxable) subtotals.push([category, taxable, divideRoundingHalfUp(taxable * category.percent, 100)])
  }
  const lineTotal = lines.reduce((sum, line) => sum + line.netCents, 0)
  const taxExclusive = lineTotal - allowanceCents + chargeCents
  const taxTotal = subtotals.reduce((sum, [, , tax]) => sum + tax, 0)
  const taxInclusive = taxExclusive + taxTotal

  let timesheet = "Datum;Mitarbeiter;Stunden;Taetigkeit\n"
  for (let day = 3; day < 29; day++) {
    const person = random.pick(["A. Weber", "J. Novak", "S. Yilmaz"])
    const hours = random.pick(["4,0", "7,5", "8,0"])
    const task = random.pick(["Schnittstelle UBL-Export", "Code-Review", "Testdaten XRechnung", "Deployment"])
    timesheet += `2026-11-${String(day).padStart(2, "0")};${person};${hours};${task}\n`
  }
  const attachment = Buffer.from(timesheet, "utf8").toString("base64")

  const shownLines = 40
  const invoiceCopy = pdfDocument([
    "Rechnung 2026-RE-118734",
    "Nordlicht Software GmbH · Hafenstraße 12 · 20457 Hamburg",
    "an Stadtwerke Beispielstadt",
    "Rechnungsdatum 2026-12-04 · fällig 2027-01-03",
    "",
    "Pos.  Menge  Artikel  Netto EUR",
    ...lines
      .slice(0, shownLines)
      .map(
        (line) =>
          `${line.number}  ${quantity(line.quantityTenths).replace(".", ",")}  ${line.article.name}  ${money(line.netCents)}`,
      ),
    `... und ${lines.length - shownLines} weitere Positionen`,
    "",
    `Summe netto ${money(taxExclusive)} EUR`,
    `Umsatzsteuer ${money(taxTotal)} EUR`,
    `Gesamtbetrag ${money(taxInclusive)} EUR`,
    `Bereits gezahlt ${money(prepaidCents)} EUR`,
    `Zahlbetrag ${money(taxInclusive - prepaidCents)} EUR`,
    "",
    "Diese PDF-Datei ist eine Kopie zur Ansicht. Maßgeblich ist die XML-Rechnung.",
  ]).toString("base64")

  const items = [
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
    "<cac:AdditionalDocumentReference>",
    "<cbc:ID>Stundennachweis-2026-11</cbc:ID>",
    "<cbc:DocumentDescription>Stundennachweis November 2026 (CSV)</cbc:DocumentDescription>",
    "<cac:Attachment>",
    `<cbc:EmbeddedDocumentBinaryObject mimeCode="text/csv" filename="stundennachweis-2026-11.csv">${attachment}</cbc:EmbeddedDocumentBinaryObject>`,
    "</cac:Attachment>",
    "</cac:AdditionalDocumentReference>",
    "<cac:AdditionalDocumentReference>",
    "<cbc:ID>Rechnungskopie-2026-RE-118734</cbc:ID>",
    "<cbc:DocumentDescription>Rechnung als PDF, nur zur Ansicht</cbc:DocumentDescription>",
    "<cac:Attachment>",
    `<cbc:EmbeddedDocumentBinaryObject mimeCode="application/pdf" filename="rechnung-2026-RE-118734.pdf">${invoiceCopy}</cbc:EmbeddedDocumentBinaryObject>`,
    "</cac:Attachment>",
    "</cac:AdditionalDocumentReference>",
    "<cac:ProjectReference>",
    "<cbc:ID>PRJ-EINV-MIGRATION</cbc:ID>",
    "</cac:ProjectReference>",
    "<cac:AccountingSupplierParty>",
    ...partyItems({
      endpoint: "rechnung@nordlicht.example",
      name: "Nordlicht Software",
      street: "Hafenstraße 12",
      city: "Hamburg",
      postalZone: "20457",
      vatId: "DE123456789",
      legalName: "Nordlicht Software GmbH",
      contact: ["Lena Vogt", "+49 40 1234567", "l.vogt@nordlicht.example"],
    }),
    "</cac:AccountingSupplierParty>",
    "<cac:AccountingCustomerParty>",
    ...partyItems({
      endpoint: "eingangsrechnung@stadtwerke-beispiel.example",
      name: "Stadtwerke Beispielstadt",
      street: "Am Wasserturm 3",
      city: "Beispielstadt",
      postalZone: "12345",
      vatId: "DE811234567",
      legalName: "Stadtwerke Beispielstadt GmbH",
      contact: ["Zentrale Rechnungsprüfung", "+49 30 9876543", "kreditoren@stadtwerke-beispiel.example"],
    }),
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
    "<cac:AllowanceCharge>",
    "<cbc:ChargeIndicator>false</cbc:ChargeIndicator>",
    "<cbc:AllowanceChargeReasonCode>95</cbc:AllowanceChargeReasonCode>",
    "<cbc:AllowanceChargeReason>Treuerabatt Rahmenvertrag</cbc:AllowanceChargeReason>",
    amount("cbc:Amount", allowanceCents),
    ...taxCategory("TaxCategory", STANDARD),
    "</cac:AllowanceCharge>",
    "<cac:AllowanceCharge>",
    "<cbc:ChargeIndicator>true</cbc:ChargeIndicator>",
    "<cbc:AllowanceChargeReasonCode>FC</cbc:AllowanceChargeReasonCode>",
    "<cbc:AllowanceChargeReason>Versand und Verpackung</cbc:AllowanceChargeReason>",
    amount("cbc:Amount", chargeCents),
    ...taxCategory("TaxCategory", STANDARD),
    "</cac:AllowanceCharge>",
    "<cac:TaxTotal>",
    amount("cbc:TaxAmount", taxTotal),
    ...subtotals.flatMap(([category, taxable, tax]) => [
      "<cac:TaxSubtotal>",
      amount("cbc:TaxableAmount", taxable),
      amount("cbc:TaxAmount", tax),
      ...taxCategory("TaxCategory", category),
      "</cac:TaxSubtotal>",
    ]),
    "</cac:TaxTotal>",
    "<cac:LegalMonetaryTotal>",
    amount("cbc:LineExtensionAmount", lineTotal),
    amount("cbc:TaxExclusiveAmount", taxExclusive),
    amount("cbc:TaxInclusiveAmount", taxInclusive),
    amount("cbc:AllowanceTotalAmount", allowanceCents),
    amount("cbc:ChargeTotalAmount", chargeCents),
    amount("cbc:PrepaidAmount", prepaidCents),
    amount("cbc:PayableAmount", taxInclusive - prepaidCents),
    "</cac:LegalMonetaryTotal>",
    ...lines.flatMap((line) => invoiceLineItems(line, random)),
    "</ubl:Invoice>",
  ]
  return indentByTags(items)
}

mkdirSync(OUT_DIR, { recursive: true })
const samples: Record<string, string | Uint8Array> = {
  "encoding-latin1.xml": latin1Sample(),
  "encoding-utf16-bom.xml": utf16Sample(),
  "deep-nesting.xml": deepNestingSample(),
  "large-catalog.xml": largeCatalogSample(),
  "einvoice-xrechnung-ubl-large.xml": xrechnungSample(),
  "limitation-empty.xml": "",
}
for (const [name, content] of Object.entries(samples)) {
  await Bun.write(path.join(OUT_DIR, name), content)
  console.log(path.join(OUT_DIR, name))
}
