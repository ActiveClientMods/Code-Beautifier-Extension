/**
 * The large catalogue of products.
 *
 * @packageDocumentation
 */

import { money } from "./money"
import { Random } from "./random"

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
export function largeCatalogSample(): string {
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
