import { describe, expect, spyOn, test } from "bun:test";
import { BATCH_SIZE, EntryBatch, FLUSH_DELAY_MS } from "../../../src/log/batch.ts";
import type { LogEntry } from "../../../src/log/entry.ts";

/**
 * Makes an entry.
 *
 * @param message - Its message.
 * @returns The entry.
 */
function entry(message: string): LogEntry {
  return { time: 0, level: "debug", script: "options", session: "00000000", category: "ui", message, properties: {} };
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
