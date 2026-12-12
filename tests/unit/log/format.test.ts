import { describe, expect, test } from "bun:test";
import type { LogEntry } from "../../../src/log/entry.ts";
import { formatEntry, formatLog, logFileName } from "../../../src/log/format.ts";

const ENTRY: LogEntry = {
  time: Date.UTC(2026, 11, 12, 9, 15, 30, 123),
  level: "info",
  script: "workspace",
  session: "3f9a1c2e",
  category: "workspace.tabs",
  message: "Opened invoice.xml",
  properties: { tab: "t4" },
};

describe("log format", () => {
  test("writes an entry as one line with its fields in a fixed order", () => {
    expect(formatEntry(ENTRY)).toBe(
      '2026-12-12T09:15:30.123Z INFO  workspace  3f9a1c2e workspace.tabs Opened invoice.xml {"tab":"t4"}',
    );
  });

  test("lines up the columns whatever the level and script", () => {
    const line = formatEntry({ ...ENTRY, level: "warning", script: "content", properties: {} });
    expect(line).toBe("2026-12-12T09:15:30.123Z WARN  content    3f9a1c2e workspace.tabs Opened invoice.xml");
    expect(formatEntry({ ...ENTRY, script: "background" }).indexOf("3f9a1c2e")).toBe(line.indexOf("3f9a1c2e"));
  });

  test("keeps an entry on one line", () => {
    expect(formatEntry({ ...ENTRY, message: "first\nsecond\r\nthird", properties: {} })).toEndWith(
      "first\\nsecond\\nthird",
    );
  });

  test("writes a log with a header, oldest entry first", () => {
    const later = { ...ENTRY, time: ENTRY.time + 1000, message: "Closed invoice.xml" };
    const text = formatLog([later, ENTRY], { version: "1.6.2", browser: "Test", time: ENTRY.time });
    const lines = text.split("\n");
    expect(lines.slice(0, 4)).toEqual([
      "# Code Language Beautifier 1.6.2",
      "# Browser: Test",
      "# Downloaded: 2026-12-12T09:15:30.123Z",
      "# Entries: 2",
    ]);
    expect(lines[5]).toContain("Opened invoice.xml");
    expect(lines[6]).toContain("Closed invoice.xml");
    expect(text).toEndWith("\n");
  });

  test("names a log after the local time", () => {
    expect(logFileName(new Date(2026, 0, 5, 7, 8, 9).getTime())).toBe("code-language-beautifier-2026-01-05-070809.log");
  });
});
