import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { decodeFile } from "../../../../src/formats/core/decode.ts";
import { Formatter } from "../../../../src/formats/core/formatter.ts";
import { languageOf } from "../../../../src/formats/languages.ts";
import { JSON_LANGUAGE } from "../../../../src/formats/json/json-file.ts";
import { DEFAULT_SETTINGS } from "../../../../src/settings/settings.ts";
import { LayoutPolicy } from "../../../../src/formats/xml/layout.ts";
import { XmlSyntax } from "../../../../src/formats/xml/xml-syntax.ts";
import { parseXml } from "../../support/xml.ts";

const policy = new LayoutPolicy({ inlineTextMaxLength: 80, openingTagMaxLength: 60 });

/**
 * Creates a formatter for XML whose top-level nodes are known.
 *
 * @param nodes - The top-level nodes.
 * @returns The formatter.
 */
function xmlFormatter(nodes: readonly Node[]): Formatter<Node> {
  return new Formatter(new XmlSyntax(policy, new Set(nodes)), "  ");
}

/**
 * Formats a document that has only a root element.
 *
 * @param xml - The XML.
 * @returns What Copy would put on the clipboard.
 */
function format(xml: string): string {
  const root = parseXml(xml);
  return xmlFormatter([root]).formatAll([root]);
}

describe("XmlFormatter", () => {
  test("indents nested elements and keeps short text inline", () => {
    const xml = `<orders><order id="1"><name>Jane &amp; John</name><empty/></order><!-- end --></orders>`;
    expect(format(xml)).toBe(
      [
        "<orders>",
        `  <order id="1">`,
        "    <name>Jane &amp; John</name>",
        "    <empty/>",
        "  </order>",
        "  <!-- end -->",
        "</orders>",
        "",
      ].join("\n"),
    );
  });

  test("puts the declaration first", () => {
    const declaration = document.createProcessingInstruction("xml", `version="1.0"`);
    const nodes = [declaration, parseXml("<a/>")];
    const text = xmlFormatter(nodes).formatAll(nodes);
    expect(text).toBe(`<?xml version="1.0"?>\n<a/>\n`);
  });

  test("removes the indent of multi-line text but keeps its inner indent", () => {
    const xml = "<a><note>\n      Leave at the door.\n        Ring twice.\n    </note></a>";
    expect(format(xml)).toBe("<a>\n  <note>\n    Leave at the door.\n      Ring twice.\n  </note>\n</a>\n");
  });

  test("puts each attribute on a line of its own when the opening tag is long", () => {
    const xml = `<a><address street="12 Long Street Name" city="Springfield" country="US"/></a>`;
    expect(format(xml)).toBe(
      `<a>\n  <address\n    street="12 Long Street Name"\n    city="Springfield"\n    country="US"/>\n</a>\n`,
    );
  });

  test("escapes attribute values so they read back the same", () => {
    const element = parseXml("<a/>");
    element.setAttribute("title", `say "hi" & <wave>\nnow`);
    expect(xmlFormatter([element]).format(element)).toBe(`<a title="say &quot;hi&quot; &amp; &lt;wave>&#10;now"/>\n`);
  });

  test("formats one element on its own, as Copy element does", () => {
    const root = parseXml("<a><b><c>1</c></b></a>");
    const b = root.firstElementChild;
    expect(b && xmlFormatter([root]).format(b)).toBe("<b>\n  <c>1</c>\n</b>\n");
  });

  test("reads back as the same XML, and formatting it again changes nothing", () => {
    const xml = `<ord:orders xmlns:ord="urn:o" note="a &amp; b"><ord:order id="A-1"><title>USB-C cable &lt;1m&gt;</title><text>
        First line
          second line
      </text><!-- awaiting payment --><empty/></ord:order></ord:orders>`;
    const formatted = format(xml);
    expect(format(formatted)).toBe(formatted);
    const original = parseXml(xml);
    const copy = parseXml(formatted);
    expect(copy.getElementsByTagName("*").length).toBe(original.getElementsByTagName("*").length);
    expect(copy.getAttribute("note")).toBe("a & b");
    expect(copy.getElementsByTagName("title")[0]?.textContent).toBe("USB-C cable <1m>");
  });
});

describe("XmlFormatter.lineNumbers", () => {
  const xml = [
    "<orders>",
    `<order id="1" street="12 Long Street Name" city="Springfield" country="US"><name>Jane</name></order>`,
    "<!-- two\nlines -->",
    "<note>\n  first line\n  second line\n</note>",
    "<empty/>",
    "</orders>",
  ].join("");
  const nodes = [document.createProcessingInstruction("xml", `version="1.0"`), parseXml(xml)];
  const formatter = xmlFormatter(nodes);
  const lines = formatter.formatAll(nodes).split("\n");
  const numbers = formatter.lineNumbers(nodes);

  test("counts every line of the formatted text", () => {
    expect(numbers.count).toBe(lines.length - 1);
  });

  test("each node starts on the line the formatted text shows it on", () => {
    expect(numbers.start.size).toBeGreaterThan(5);
    for (const [node, line] of numbers.start) {
      const text = lines[line - 1]?.trimStart() ?? "";
      if (node.nodeType === Node.ELEMENT_NODE) expect(text).toStartWith(`<${node.nodeName}`);
      else if (node.nodeType === Node.COMMENT_NODE) expect(text).toStartWith("<!--");
      else if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) expect(text).toBe(`<?xml version="1.0"?>`);
      else expect(text).toBe(node.textContent?.trim().split("\n")[0]?.trim() ?? "");
    }
  });

  test("closing tags on lines of their own are found too", () => {
    for (const [element, line] of numbers.closingLine) {
      expect(lines[line - 1]?.trimStart()).toBe(`</${element.nodeName}>`);
    }
    expect([...numbers.closingLine.keys()].map((element) => element.nodeName)).toEqual(["order", "note", "orders"]);
  });

  test("the text a node starts with may go on over several lines", () => {
    const spans = [...numbers.start].map(([node, line]) => [
      node.nodeName,
      (numbers.lastOpeningLine.get(node) ?? 0) - line,
    ]);
    expect(Object.fromEntries(spans)).toMatchObject({
      orders: 0,
      order: 4,
      name: 0,
      "#comment": 1,
      note: 0,
      "#text": 1,
      empty: 0,
    });
  });
});

describe("Formatter.tokenLines", () => {
  test("gives the lines of the formatted text of every sample, token by token", () => {
    const folder = new URL("../../../../samples/", import.meta.url);
    const names = readdirSync(folder).filter((name) => languageOf(name) !== undefined);
    expect(names.length).toBeGreaterThan(20);
    for (const name of names) {
      const text = decodeFile(readFileSync(new URL(name, folder)));
      const { nodes, syntax } = languageOf(name)?.read(text, name, DEFAULT_SETTINGS) ?? { nodes: [], syntax: null };
      if (!syntax) continue;
      const formatter = new Formatter(syntax, "  ");
      const joined = formatter.tokenLines(nodes).map((tokens) => tokens.map((token) => token.text).join(""));
      const expected = formatter.formatAll(nodes);
      expect(joined.map((line) => `${line}\n`).join("")).toBe(expected);
    }
  });

  test("keeps the kind of each token and puts the indentation in front as plain text", () => {
    const { nodes, syntax } = JSON_LANGUAGE.read(`{"name": "Jane", "tags": [1]}`, "a.json", DEFAULT_SETTINGS);
    const lines = new Formatter(syntax, "  ").tokenLines(nodes);
    expect(lines.length).toBe(6);
    expect(lines[1]).toEqual([
      { kind: "plain", text: "  " },
      { kind: "key", text: `"name"` },
      { kind: "punctuation", text: ":" },
      { kind: "plain", text: " " },
      { kind: "value", text: `"Jane"` },
      { kind: "punctuation", text: "," },
    ]);
  });

  test("indents the lines a token breaks into, and keeps empty lines empty", () => {
    const root = parseXml("<a><note>\n      Leave at the door.\n\n        Ring twice.\n    </note></a>");
    const lines = xmlFormatter([root]).tokenLines([root]);
    const texts = lines.map((tokens) => tokens.map((token) => token.text).join(""));
    expect(texts).toEqual(["<a>", "  <note>", "    Leave at the door.", "", "      Ring twice.", "  </note>", "</a>"]);
    expect(lines[3]).toEqual([]);
    expect(lines[4]?.[0]).toEqual({ kind: "plain", text: "    " });
  });

  test("gives no lines for a file without nodes", () => {
    expect(xmlFormatter([]).tokenLines([])).toEqual([]);
  });
});
