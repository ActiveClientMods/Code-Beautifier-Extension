import { describe, expect, test } from "bun:test";
import { dedentLines, displayLines, preservesWhitespace } from "../../../../src/formats/xml/whitespace.ts";
import { parseXml, withSpace } from "../../support/xml.ts";

describe("dedentLines", () => {
  test("removes the indent shared by all lines", () => {
    expect(dedentLines("\n    one\n      two\n    three")).toEqual(["", "one", "  two", "three"]);
  });

  test("ignores the first line when it follows the tag directly", () => {
    expect(dedentLines(" first\n    second\n    third")).toEqual([" first", "second", "third"]);
  });

  test("ignores blank lines when measuring the indent", () => {
    expect(dedentLines("\n    a\n\n    b")).toEqual(["", "a", "", "b"]);
  });

  test("treats CRLF and CR as line breaks", () => {
    expect(dedentLines("\r\n  a\r  b")).toEqual(["", "a", "b"]);
  });
});

describe("displayLines", () => {
  test("drops blank lines around the text and trailing spaces", () => {
    expect(displayLines("\n\n    Leave at the back door.   \n      Ring twice.\n  ")).toEqual([
      "Leave at the back door.",
      "  Ring twice.",
    ]);
  });

  test("returns nothing for whitespace only", () => {
    expect(displayLines(" \n\t \n")).toEqual([]);
  });
});

describe("preservesWhitespace", () => {
  test("is false without xml:space", () => {
    expect(preservesWhitespace(parseXml("<a><b/></a>"))).toBe(false);
  });

  test("is inherited from the nearest ancestor that sets xml:space", () => {
    const root = withSpace(parseXml("<a><b><c/></b></a>"), "preserve");
    const b = root.firstElementChild;
    const c = b?.firstElementChild;
    expect(c && preservesWhitespace(c)).toBe(true);
    if (b) withSpace(b, "default");
    expect(c && preservesWhitespace(c)).toBe(false);
  });
});
