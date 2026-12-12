import { describe, expect, test } from "bun:test";
import type { LogRecord } from "@logtape/logtape";
import { createSession, MAX_TEXT_LENGTH, readEntry, toEntry, toPlain } from "../../../src/log/entry.ts";

/**
 * Makes a record as LogTape hands it to a sink.
 *
 * @param fields - The fields that differ from a plain info record.
 * @returns The record.
 */
function record(fields: Partial<LogRecord>): LogRecord {
  return {
    category: ["beautifier", "workspace", "tabs"],
    level: "info",
    message: ["Opened ", "invoice.xml", ""],
    rawMessage: "Opened {name}",
    timestamp: Date.UTC(2026, 11, 12, 9, 15, 30, 123),
    properties: { name: "invoice.xml" },
    ...fields,
  };
}

const SOURCE = { script: "workspace", session: "3f9a1c2e" } as const;

describe("log entries", () => {
  test("hold the fields of a record, with the values in the message", () => {
    expect(toEntry(record({}), SOURCE, "beautifier")).toEqual({
      time: Date.UTC(2026, 11, 12, 9, 15, 30, 123),
      level: "info",
      script: "workspace",
      session: "3f9a1c2e",
      category: "workspace.tabs",
      message: "Opened invoice.xml",
      properties: { name: "invoice.xml" },
    });
  });

  test("keep the category of a record from elsewhere whole", () => {
    expect(toEntry(record({ category: ["logtape", "meta"] }), SOURCE, "beautifier").category).toBe("logtape.meta");
  });

  test("write errors and other values in the message", () => {
    const message = ["Failed ", new TypeError("bad"), " with ", { code: 4 }, ""];
    expect(toEntry(record({ message }), SOURCE, "beautifier").message).toBe('Failed TypeError: bad with {"code":4}');
  });

  test("turn properties into plain JSON values", () => {
    const error = new RangeError("too far");
    const plain = toPlain({
      error,
      big: 10n,
      nan: Number.NaN,
      skip: () => 1,
      list: [1, undefined],
      nested: { a: { b: { c: { d: 1 } } } },
    });
    expect(plain).toEqual({
      error: { name: "RangeError", message: "too far", stack: error.stack },
      big: "10",
      nan: "NaN",
      list: [1, null],
      nested: { a: { b: {} } },
    });
    expect(toPlain(document.createElement("button"))).toBe("<button>");
  });

  test("cut long texts", () => {
    const long = "x".repeat(MAX_TEXT_LENGTH + 5);
    expect(toPlain(long)).toBe(`${"x".repeat(MAX_TEXT_LENGTH)}… (5 more)`);
  });

  test("are read back only when every field is well-formed", () => {
    const entry = toEntry(record({}), SOURCE, "beautifier");
    expect(readEntry(entry)).toEqual(entry);
    expect(readEntry({ ...entry, level: "loud" })).toBeUndefined();
    expect(readEntry({ ...entry, script: "page" })).toBeUndefined();
    expect(readEntry({ ...entry, time: "now" })).toBeUndefined();
    expect(readEntry({ ...entry, message: undefined })).toBeUndefined();
    expect(readEntry("entry")).toBeUndefined();
  });

  test("name each page load with eight hexadecimal digits", () => {
    expect(createSession()).toMatch(/^[0-9a-f]{8}$/);
    expect(createSession()).not.toBe(createSession());
  });
});
