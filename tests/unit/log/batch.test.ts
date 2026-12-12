import { describe, expect, spyOn, test } from "bun:test";
import { BATCH_SIZE, EntryBatch, FLUSH_DELAY_MS, MAX_ENTRIES_PER_MINUTE } from "../../../src/log/batch.ts";
import type { LogEntry } from "../../../src/log/entry.ts";

/**
 * Makes an entry.
 *
 * @param message - Its message.
 * @param time - When it was written, in milliseconds since 1970.
 * @returns The entry.
 */
function entry(message: string, time = 0): LogEntry {
  return { time, level: "debug", script: "options", session: "00000000", category: "ui", message, properties: {} };
}

describe("batches of log entries", () => {
  test("are handed on together a while after their first entry", () => {
    const delivered: string[][] = [];
    const batch = new EntryBatch((entries) => {
      delivered.push(entries.map(({ message }) => message));
      return Promise.resolve();
    });
    const timers = spyOn(globalThis, "setTimeout");
    try {
      batch.add(entry("a"));
      batch.add(entry("b"));
      expect(delivered).toEqual([]);
      expect(timers).toHaveBeenCalledTimes(1);
      const [later, delay] = timers.mock.calls[0] ?? [];
      expect(delay).toBe(FLUSH_DELAY_MS);
      if (typeof later === "function") later();
      expect(delivered).toEqual([["a", "b"]]);
    } finally {
      timers.mockRestore();
    }
  });

  test("are handed on at once when full", async () => {
    const sizes: number[] = [];
    const batch = new EntryBatch((entries) => {
      sizes.push(entries.length);
      return Promise.resolve();
    });
    for (let i = 0; i < BATCH_SIZE + 1; i++) batch.add(entry(String(i)));
    expect(sizes).toEqual([BATCH_SIZE]);
    await batch.flush();
    expect(sizes).toEqual([BATCH_SIZE, 1]);
  });

  test("drop entries that can't be handed on, and say so once", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const batch = new EntryBatch(() => Promise.reject(new Error("full")));
      batch.add(entry("a"));
      await batch.flush();
      batch.add(entry("b"));
      await batch.flush();
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  test("take at most so many entries a minute, and count the dropped ones in a warning", async () => {
    const delivered: LogEntry[] = [];
    const batch = new EntryBatch((entries) => {
      delivered.push(...entries);
      return Promise.resolve();
    });
    for (let i = 0; i < MAX_ENTRIES_PER_MINUTE + 5; i++) batch.add(entry(String(i), 1000));
    await batch.flush();
    expect(delivered).toHaveLength(MAX_ENTRIES_PER_MINUTE);
    batch.add(entry("next minute", 61_000));
    await batch.flush();
    const [warning, next] = delivered.slice(MAX_ENTRIES_PER_MINUTE);
    expect(warning).toMatchObject({ level: "warning", category: "log", properties: { count: 5 } });
    expect(warning?.message).toStartWith("Dropped 5 entries");
    expect(next?.message).toBe("next minute");
  });

  test("hand on nothing when empty", async () => {
    let calls = 0;
    const batch = new EntryBatch(() => {
      calls += 1;
      return Promise.resolve();
    });
    await batch.flush();
    expect(calls).toBe(0);
  });
});
