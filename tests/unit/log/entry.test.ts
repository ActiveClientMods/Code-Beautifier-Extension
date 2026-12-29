import { describe, expect, test } from "bun:test";
import type { LogRecord } from "@logtape/logtape";
import {
  createSession,
  MAX_TEXT_LENGTH,
  readEntry,
  shortenAddresses,
  toEntry,
  toPlain,
  withoutSecrets,
} from "../../../src/log/entry.ts";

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

/** Entries of the extension, with whole addresses. */
const WHOLE = { root: "beautifier", shortenAddresses: false };

describe("log entries", () => {
  test("hold the fields of a record, with the values in the message", () => {
    expect(toEntry(record({}), SOURCE, WHOLE)).toEqual({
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
    expect(toEntry(record({ category: ["logtape", "meta"] }), SOURCE, WHOLE).category).toBe("logtape.meta");
  });

  test("write errors and other values in the message", () => {
    const message = ["Failed ", new TypeError("bad"), " with ", { code: 4 }, ""];
    expect(toEntry(record({ message }), SOURCE, WHOLE).message).toBe('Failed TypeError: bad with {"code":4}');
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

  test("shorten the addresses and paths of files to their names when asked", () => {
    expect(shortenAddresses("Could not read file:///C:/Users/anna/RE-1.xml, status 404")).toBe(
      "Could not read file:///…/RE-1.xml, status 404",
    );
    expect(shortenAddresses("file:///home/anna/a%20b.yaml#standalone")).toBe("file:///…/a%20b.yaml#standalone");
    expect(shortenAddresses("Opened C:\\Users\\anna\\RE-1.xml and \\\\server\\share\\b.json")).toBe(
      "Opened …\\RE-1.xml and …\\b.json",
    );
    expect(shortenAddresses("/root/a[1] and chrome-extension://abc/workspace.js")).toBe(
      "/root/a[1] and chrome-extension://abc/workspace.js",
    );
    const error = new Error("Failed to fetch file:///C:/Users/anna/RE-1.xml");
    const entry = toEntry(
      record({ message: ["Read ", "file:///C:/Users/anna/RE-1.xml", ""], properties: { error } }),
      SOURCE,
      { root: "beautifier", shortenAddresses: true },
    );
    expect(entry.message).toBe("Read file:///…/RE-1.xml");
    expect(entry.properties["error"]).toMatchObject({ message: "Failed to fetch file:///…/RE-1.xml" });
  });

  test("shorten web addresses to the end of their path when asked", () => {
    expect(shortenAddresses("Showing https://api.example.com/v1/users as json")).toBe(
      "Showing https://…/users as json",
    );
    expect(shortenAddresses("http://localhost:8080")).toBe("http://…/");
  });

  test("never hold what can be secret in a web address, also with whole addresses", () => {
    const address = "https://anna:pass@api.example.com/v1/users?key=secret#token=secret";
    expect(withoutSecrets(`Showing ${address}, "${address}"`)).toBe(
      'Showing https://api.example.com/v1/users "https://api.example.com/v1/users"',
    );
    const error = new Error(`Failed at ${address}`);
    for (const shorten of [true, false]) {
      const entry = toEntry(record({ message: ["At ", address, ""], properties: { address, error } }), SOURCE, {
        root: "beautifier",
        shortenAddresses: shorten,
      });
      expect(JSON.stringify(entry)).not.toMatch(/secret|pass|anna/);
      expect(entry.message).toBe(shorten ? "At https://…/users" : "At https://api.example.com/v1/users");
    }
  });

  test("cut long texts", () => {
    const long = "x".repeat(MAX_TEXT_LENGTH + 5);
    expect(toPlain(long)).toBe(`${"x".repeat(MAX_TEXT_LENGTH)}… (5 more)`);
  });

  test("are read back only when every field is well-formed", () => {
    const entry = toEntry(record({}), SOURCE, WHOLE);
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
