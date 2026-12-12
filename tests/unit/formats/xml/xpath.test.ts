import { describe, expect, test } from "bun:test";
import { findByPath, xpathOf, xpathStep } from "../../../../src/formats/xml/xpath.ts";
import { parseXml } from "../../support/xml.ts";

const root = parseXml(
  `<ord:orders xmlns:ord="urn:o"><ord:order/><ord:order><items><item/><item/><note/></items></ord:order></ord:orders>`,
);
const topLevel = new Set<Node>([root]);
const [, secondOrder] = root.children;
const items = secondOrder?.firstElementChild;
const [, secondItem, note] = items?.children ?? [];

describe("xpathStep", () => {
  test("names an element without an index when no sibling shares its name", () => {
    expect(xpathStep(root)).toBe("ord:orders");
    expect(note && xpathStep(note)).toBe("note");
  });

  test("counts siblings with the same name from 1", () => {
    expect(secondOrder && xpathStep(secondOrder)).toBe("ord:order[2]");
    expect(secondItem && xpathStep(secondItem)).toBe("item[2]");
  });
});

describe("xpathOf", () => {
  test("joins the steps from the top level down", () => {
    expect(secondItem && xpathOf(secondItem, topLevel)).toBe("/ord:orders/ord:order[2]/items/item[2]");
  });

  test("is just the root for the root", () => {
    expect(xpathOf(root, topLevel)).toBe("/ord:orders");
  });
});

describe("findByPath", () => {
  const invoice = parseXml(
    `<Invoice xmlns="urn:inv" xmlns:cac="urn:cac" xmlns:cbc="urn:cbc">` +
      `<cbc:ID>1</cbc:ID>` +
      `<cac:InvoiceLine><cbc:ID>a</cbc:ID></cac:InvoiceLine>` +
      `<cac:InvoiceLine><cbc:ID>b</cbc:ID><cbc:Amount currencyID="EUR">5</cbc:Amount></cac:InvoiceLine>` +
      `</Invoice>`,
  );
  const invoiceTop = new Set<Node>([invoice]);
  const secondLine = invoice.children[2];
  const amount = secondLine?.children[1];

  test("finds every element from the path Copy XPath gives it", () => {
    for (const element of [root, ...Array.from(root.querySelectorAll("*"))]) {
      expect(findByPath(xpathOf(element, topLevel), topLevel)).toBe(element);
    }
  });

  test("reads the paths of Schematron and the KoSIT validator", () => {
    const path =
      "/*:Invoice[namespace-uri()='urn:inv'][1]" +
      "/*:InvoiceLine[namespace-uri()='urn:cac'][2]" +
      "/*:Amount[namespace-uri()='urn:cbc'][1]";
    expect(findByPath(path, invoiceTop)).toBe(amount ?? null);
  });

  test("reads Saxon's paths with namespace URIs in braces", () => {
    expect(findByPath("/Q{urn:inv}Invoice[1]/Q{urn:cac}InvoiceLine[2]", invoiceTop)).toBe(secondLine ?? null);
  });

  test("points an attribute or text step to its element", () => {
    expect(findByPath("/Invoice/cac:InvoiceLine[2]/cbc:Amount/@currencyID", invoiceTop)).toBe(amount ?? null);
    expect(findByPath("/Invoice/cac:InvoiceLine[2]/cbc:Amount/text()", invoiceTop)).toBe(amount ?? null);
  });

  test("takes the first match when a step has no position", () => {
    expect(findByPath("/Invoice/cac:InvoiceLine", invoiceTop)).toBe(invoice.children[1] ?? null);
  });

  test("returns null for missing elements, wrong namespaces and unsupported XPath", () => {
    expect(findByPath("/Invoice/cac:InvoiceLine[3]", invoiceTop)).toBeNull();
    expect(findByPath("/*:Invoice[namespace-uri()='urn:other']", invoiceTop)).toBeNull();
    expect(findByPath("//cbc:ID", invoiceTop)).toBeNull();
    expect(findByPath("/Invoice/cbc:ID[. = '1']", invoiceTop)).toBeNull();
    expect(findByPath("Invoice", invoiceTop)).toBeNull();
    expect(findByPath("/", invoiceTop)).toBeNull();
  });
});
