import { describe, expect, test } from "bun:test";
import { LayoutPolicy } from "../../../../src/formats/xml/layout.ts";
import { parseXml, withSpace } from "../../support/xml.ts";

const policy = new LayoutPolicy({ inlineTextMaxLength: 20, openingTagMaxLength: 30 });

describe("LayoutPolicy.layoutOf", () => {
  test("an element without children is empty", () => {
    expect(policy.layoutOf(parseXml("<a/>"))).toEqual({ kind: "empty" });
  });

  test("short text stays on the line of its tags, trimmed", () => {
    expect(policy.layoutOf(parseXml("<a>  short  </a>"))).toEqual({
      kind: "inline",
      text: "short",
      isCData: false,
      isVerbatim: false,
    });
  });

  test("whitespace only is drawn as an empty pair of tags", () => {
    expect(policy.layoutOf(parseXml("<a>\n   </a>"))).toMatchObject({ kind: "inline", text: "" });
  });

  test("long text and text over several lines go on lines of their own", () => {
    expect(policy.layoutOf(parseXml("<a>this text is longer than twenty</a>")).kind).toBe("block");
    expect(policy.layoutOf(parseXml("<a>two\nlines</a>")).kind).toBe("block");
  });

  test("child elements and comments go on lines of their own", () => {
    const element = parseXml("<a>\n  <b/>\n  <!-- c -->\n</a>");
    const layout = policy.layoutOf(element);
    expect(layout.kind).toBe("block");
    expect(layout.kind === "block" && layout.children.map((child) => child.nodeType)).toEqual([
      Node.ELEMENT_NODE,
      Node.COMMENT_NODE,
    ]);
  });

  test("with xml:space preserve, short text keeps its spaces", () => {
    expect(policy.layoutOf(withSpace(parseXml("<a> x </a>"), "preserve"))).toEqual({
      kind: "inline",
      text: " x ",
      isCData: false,
      isVerbatim: true,
    });
  });

  test("with xml:space preserve, mixed content is shown exactly as written", () => {
    expect(policy.layoutOf(withSpace(parseXml("<a> x <b/> </a>"), "preserve"))).toEqual({ kind: "verbatim" });
  });
});

describe("LayoutPolicy.wrapsAttributes", () => {
  test("puts each attribute on a line of its own when the opening tag is too long", () => {
    expect(policy.wrapsAttributes(parseXml(`<a first="1234567890" second="1234567890"/>`))).toBe(true);
  });

  test("keeps short opening tags on one line", () => {
    expect(policy.wrapsAttributes(parseXml(`<a x="1" y="2"/>`))).toBe(false);
  });

  test("never wraps a single attribute", () => {
    expect(policy.wrapsAttributes(parseXml(`<a only="a value far longer than thirty characters"/>`))).toBe(false);
  });
});
