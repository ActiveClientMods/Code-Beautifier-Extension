import { describe, expect, test } from "bun:test";
import { splitLongLines, type TextPart } from "../../../../src/formats/core/long-lines.ts";

/**
 * Joins the texts of parts, which must give back the text they were split from.
 *
 * @param parts - The parts.
 * @returns The joined text.
 */
const join = (parts: readonly TextPart[]): string => parts.map(({ text }) => text).join("");

describe("splitting long lines", () => {
  test("keeps a text without long lines as one run", () => {
    const text = "<a>\n  <b>short</b>\n</a>\n";
    expect(splitLongLines(text, 20)).toEqual([{ kind: "text", text }]);
  });

  test("takes out a long line between runs, its line break staying with the run after it", () => {
    const long = "x".repeat(30);
    expect(splitLongLines(`<a>\n${long}\n</a>`, 20)).toEqual([
      { kind: "text", text: "<a>\n" },
      { kind: "long", text: long },
      { kind: "text", text: "\n</a>" },
    ]);
  });

  test("counts a line exactly at the limit as short and one character more as long", () => {
    expect(splitLongLines("y".repeat(20), 20)).toEqual([{ kind: "text", text: "y".repeat(20) }]);
    expect(splitLongLines("y".repeat(21), 20)).toEqual([{ kind: "long", text: "y".repeat(21) }]);
  });

  test("does not count the carriage return of a Windows line break", () => {
    const atLimit = `${"z".repeat(20)}\r\nend`;
    expect(splitLongLines(atLimit, 20)).toEqual([{ kind: "text", text: atLimit }]);
    const long = "z".repeat(21);
    expect(splitLongLines(`a\r\n${long}\r\nb`, 20)).toEqual([
      { kind: "text", text: "a\r\n" },
      { kind: "long", text: long },
      { kind: "text", text: "\r\nb" },
    ]);
  });

  test("handles long lines at the start, at the end and right after each other", () => {
    const one = "1".repeat(25);
    const two = "2".repeat(25);
    expect(splitLongLines(`${one}\n${two}`, 20)).toEqual([
      { kind: "long", text: one },
      { kind: "text", text: "\n" },
      { kind: "long", text: two },
    ]);
    expect(splitLongLines(`${one}\n`, 20)).toEqual([
      { kind: "long", text: one },
      { kind: "text", text: "\n" },
    ]);
  });

  test("returns nothing for an empty text and keeps empty lines in their run", () => {
    expect(splitLongLines("", 20)).toEqual([]);
    expect(splitLongLines("\n\n", 0)).toEqual([{ kind: "text", text: "\n\n" }]);
  });

  test("always gives back the text when the parts are joined", () => {
    const texts = [
      "",
      "\n",
      "a\nbb\nccc",
      `${"q".repeat(50)}\r\n\r\n${"w".repeat(10)}\n${"e".repeat(70)}`,
      "😀".repeat(40),
    ];
    for (const text of texts) {
      for (const limit of [0, 5, 20, 100]) expect(join(splitLongLines(text, limit))).toBe(text);
    }
  });
});
