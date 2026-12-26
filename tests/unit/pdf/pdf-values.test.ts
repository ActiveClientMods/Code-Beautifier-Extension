import { describe, expect, test } from "bun:test";
import { PdfName, PdfParser, PdfReference, PdfString, type PdfValue } from "../../../src/pdf/pdf-values.ts";

/**
 * Reads one value.
 *
 * @param text - The text it is written as.
 * @returns The value.
 */
function read(text: string): PdfValue {
  return new PdfParser(text, 0).value();
}

/**
 * Reads a string.
 *
 * @param text - The text it is written as.
 * @returns Its characters, one for each byte, or undefined if the value is no string.
 */
function readString(text: string): string | undefined {
  const value = read(text);
  return value instanceof PdfString ? String.fromCharCode(...value.bytes) : undefined;
}

describe("PdfParser", () => {
  test("reads simple values", () => {
    expect([read("true"), read(" false"), read("null"), read("-12"), read("+.5"), read("3.")]).toEqual([
      true,
      false,
      null,
      -12,
      0.5,
      3,
    ]);
    expect(read("/text#2fxml")).toEqual(new PdfName("text/xml"));
    expect(read("% a comment\n 7")).toBe(7);
  });

  test("tells references from numbers", () => {
    expect(read("[1 0 R 2 0 3 0 R/A]")).toEqual(
      [new PdfReference(1), 2, 0, new PdfReference(3), new PdfName("A")].flat(),
    );
    expect(read("[1 0]")).toEqual([1, 0]);
  });

  test("reads strings with escapes, parentheses and hexadecimal digits", () => {
    expect(readString(String.raw`(a \(b\) (c) \\ \101\7)`)).toBe("a (b) (c) \\ A\x07");
    expect(readString("(one \\\r\nline\\n)")).toBe("one line\n");
    expect(readString("<FE FF 0041 5>")).toBe("\xfe\xff\0AP");
    expect(readString("(\x80\xff)")).toBe("\x80\xff");
  });

  test("reads dictionaries and arrays in each other", () => {
    const value = read("<</A<</B[1<</C(x)>>]>>/D/E>>");
    expect(value).toEqual(
      new Map<string, PdfValue>([
        ["A", new Map([["B", [1, new Map([["C", new PdfString(Uint8Array.of(0x78))]])]]])],
        ["D", new PdfName("E")],
      ]),
    );
  });

  test("gives up on what is not well-formed", () => {
    for (const text of ["", "]", "(open", "<4x>", "<< 1 2 >>", "<< /A", "[1 2", "[".repeat(5000)]) {
      expect(() => read(text)).toThrow();
    }
  });
});
