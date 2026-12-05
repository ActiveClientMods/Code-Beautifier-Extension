import { describe, expect, test } from "bun:test"
import { xpathOf, xpathStep } from "../../src/xml/xpath.ts"
import { parseXml } from "./xml.ts"

const root = parseXml(
  `<ord:orders xmlns:ord="urn:o"><ord:order/><ord:order><items><item/><item/><note/></items></ord:order></ord:orders>`,
)
const topLevel = new Set<Node>([root])
const [, secondOrder] = root.children
const items = secondOrder?.firstElementChild
const [, secondItem, note] = items?.children ?? []

describe("xpathStep", () => {
  test("names an element without an index when no sibling shares its name", () => {
    expect(xpathStep(root)).toBe("ord:orders")
    expect(note && xpathStep(note)).toBe("note")
  })

  test("counts siblings with the same name from 1", () => {
    expect(secondOrder && xpathStep(secondOrder)).toBe("ord:order[2]")
    expect(secondItem && xpathStep(secondItem)).toBe("item[2]")
  })
})

describe("xpathOf", () => {
  test("joins the steps from the top level down", () => {
    expect(secondItem && xpathOf(secondItem, topLevel)).toBe("/ord:orders/ord:order[2]/items/item[2]")
  })

  test("is just the root for the root", () => {
    expect(xpathOf(root, topLevel)).toBe("/ord:orders")
  })
})
