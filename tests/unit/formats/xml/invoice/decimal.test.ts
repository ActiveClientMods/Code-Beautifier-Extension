import { describe, expect, test } from "bun:test";
import { Decimal } from "../../../../../src/formats/xml/invoice/decimal.ts";

/**
 * Reads a number that is known to be one.
 *
 * @param text - The number.
 * @returns The number.
 * @throws When it is none.
 */
function decimal(text: string): Decimal {
  const value = Decimal.parse(text);
  if (!value) throw new Error(`${text} is not a number`);
  return value;
}

describe("Decimal", () => {
  test("reads the ways XML Schema writes decimals", () => {
    const texts = ["12", " 12.5\n", "+1.234", "-0.5", ".5", "5.", "007"];
    expect(texts.map((text) => decimal(text).toString())).toEqual([
      "12.00",
      "12.50",
      "1.234",
      "-0.50",
      "0.50",
      "5.00",
      "7.00",
    ]);
  });

  test("reads nothing else", () => {
    for (const text of ["", " ", ".", "-", "1,5", "1.190,00", "1e3", "NaN", "1 000", "12 EUR"]) {
      expect(Decimal.parse(text)).toBeNull();
    }
  });

  test("gives up quickly on a long run of digits that is no number", () => {
    const started = performance.now();
    expect(Decimal.parse(`${"1".repeat(200_000)}x`)).toBeNull();
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("adds, subtracts and multiplies exactly", () => {
    expect(decimal("0.1").plus(decimal("0.2")).compare(decimal("0.3"))).toBe(0);
    expect(decimal("1").minus(decimal("0.999")).toString()).toBe("0.001");
    expect(decimal("-1.5").times(decimal("0.25")).toString()).toBe("-0.375");
    expect(decimal("90071992547409.93").plus(decimal("0.01")).toString()).toBe("90071992547409.94");
  });

  test("divides and rounds halves up, as XPath does", () => {
    expect(decimal("10").dividedBy(decimal("3")).toString()).toBe("3.33");
    expect(decimal("1").dividedBy(decimal("-8")).toString()).toBe("-0.12");
    const rounded = ["0.005", "0.0049", "-0.005", "-0.0051", "-0.015", "1.995", "2"];
    expect(rounded.map((text) => decimal(text).rounded().toString())).toEqual([
      "0.01",
      "0.00",
      "0.00",
      "-0.01",
      "-0.01",
      "2.00",
      "2.00",
    ]);
  });

  test("compares numbers, however many decimals they have", () => {
    expect(decimal("19").compare(decimal("19.00"))).toBe(0);
    expect(decimal("-2").compare(decimal("1.5"))).toBeLessThan(0);
    expect(decimal("0.02").compare(decimal("0.019"))).toBeGreaterThan(0);
    expect(decimal("-0.7").abs().toString()).toBe("0.70");
  });
});
