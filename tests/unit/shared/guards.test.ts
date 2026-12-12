import { describe, expect, test } from "bun:test";
import {
  isBoolean,
  isFiniteNumber,
  isNonEmptyString,
  isObject,
  isString,
  oneOf,
  pickValid,
  type Schema,
  wholeNumberIn,
} from "../../../src/shared/guards.ts";

describe("the simple guards", () => {
  test("isObject accepts objects and arrays, but not null or other values", () => {
    expect([{}, { a: 1 }, []].map(isObject)).toEqual([true, true, true]);
    expect([null, undefined, "x", 1, true].map(isObject)).toEqual([false, false, false, false, false]);
  });

  test("isBoolean and isString accept only their type", () => {
    expect([true, false, 0, "true", null].map(isBoolean)).toEqual([true, true, false, false, false]);
    expect(["", "a", 1, null, undefined].map(isString)).toEqual([true, true, false, false, false]);
  });

  test("isNonEmptyString turns down the empty string", () => {
    expect(["a", " ", "", 1, null].map(isNonEmptyString)).toEqual([true, true, false, false, false]);
  });

  test("isFiniteNumber turns down NaN, the infinities and numbers as text", () => {
    expect([0, -1.5, 1e9].map(isFiniteNumber)).toEqual([true, true, true]);
    expect([Number.NaN, Infinity, -Infinity, "1", null].filter(isFiniteNumber)).toEqual([]);
  });
});

describe("oneOf", () => {
  test("accepts exactly the choices, without converting types", () => {
    const isTheme = oneOf(["light", "dark"] as const);
    expect(["light", "dark"].map(isTheme)).toEqual([true, true]);
    expect(["Light", "", null, undefined].map(isTheme)).toEqual([false, false, false, false]);
    const isLines = oneOf([0, 3, 5]);
    expect([0, 3, "3", 4].map(isLines)).toEqual([true, true, false, false]);
  });

  test("accepts nothing without choices", () => {
    expect(oneOf<string>([])("a")).toBe(false);
  });
});

describe("wholeNumberIn", () => {
  const isLength = wholeNumberIn({ min: 200, max: 1000 });

  test("accepts the limits and the whole numbers between them", () => {
    expect([200, 201, 999, 1000].map(isLength)).toEqual([true, true, true, true]);
  });

  test("turns down numbers outside, fractions, NaN and numbers as text", () => {
    expect([199, 1001, 200.5, Number.NaN, "300", null].filter(isLength)).toEqual([]);
  });
});

describe("pickValid", () => {
  /** What the checked objects look like. */
  interface Point {
    /** A number. */
    readonly x: number;
    /** A text. */
    readonly label: string;
    /** A switch. */
    readonly shown: boolean;
  }
  const POINT: Schema<Point> = { x: isFiniteNumber, label: isString, shown: isBoolean };

  test("keeps the properties that pass their checks", () => {
    expect(pickValid({ x: 1, label: "a", shown: true }, POINT)).toEqual({ x: 1, label: "a", shown: true });
  });

  test("leaves out invalid and missing properties, and those no check names", () => {
    expect(pickValid({ x: "1", label: "a", extra: 5 }, POINT)).toEqual({ label: "a" });
  });

  test("gives nothing for what isn't an object", () => {
    for (const stored of [null, undefined, "x", 1, true]) expect(pickValid(stored, POINT)).toEqual({});
  });

  test("reads only the object's own properties, not inherited ones", () => {
    const inherited: unknown = Object.create({ x: 1, label: "a" });
    expect(pickValid(inherited, POINT)).toEqual({});
  });
});
