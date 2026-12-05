/**
 * Helpers that build XML for the unit tests.
 *
 * @packageDocumentation
 */
import { XML_NAMESPACE } from "../../src/xml/nodes.ts"

/**
 * Parses XML and returns its root element.
 *
 * @param xml - Well-formed XML without CDATA sections, doctypes or processing instructions.
 * @returns The root element.
 */
export function parseXml(xml: string): Element {
  return new DOMParser().parseFromString(xml, "application/xml").documentElement
}

/**
 * Sets `xml:space` on an element. happy-dom's parser drops the namespace of this attribute.
 *
 * @param element - The element.
 * @param value - `preserve` or `default`.
 * @returns The element.
 */
export function withSpace(element: Element, value: "preserve" | "default"): Element {
  element.setAttributeNS(XML_NAMESPACE, "xml:space", value)
  return element
}
