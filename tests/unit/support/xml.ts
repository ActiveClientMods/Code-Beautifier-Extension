/**
 * Helpers that build XML for the unit tests.
 *
 * @packageDocumentation
 */
import { XHTML_NAMESPACE, XML_NAMESPACE } from "../../../src/formats/xml/nodes.ts";

/**
 * Parses XML and returns its root element.
 *
 * @param xml - Well-formed XML without CDATA sections, doctypes or processing instructions.
 * @returns The root element.
 */
export function parseXml(xml: string): Element {
  return new DOMParser().parseFromString(xml, "application/xml").documentElement;
}

/**
 * Builds the error report Chromium puts into a document that is not well-formed.
 *
 * @remarks
 * happy-dom builds such reports too, but does not find them again by their namespace.
 *
 * @param message - The text of the report.
 * @returns The `parsererror` element.
 */
export function errorReport(message: string): Element {
  const report = document.createElementNS(XHTML_NAMESPACE, "parsererror");
  const heading = report.appendChild(document.createElementNS(XHTML_NAMESPACE, "h3"));
  heading.textContent = "This page contains the following errors:";
  report.appendChild(document.createElementNS(XHTML_NAMESPACE, "div")).textContent = message;
  return report;
}

/**
 * Sets `xml:space` on an element. happy-dom's parser drops the namespace of this attribute.
 *
 * @param element - The element.
 * @param value - `preserve` or `default`.
 * @returns The element.
 */
export function withSpace(element: Element, value: "preserve" | "default"): Element {
  element.setAttributeNS(XML_NAMESPACE, "xml:space", value);
  return element;
}
