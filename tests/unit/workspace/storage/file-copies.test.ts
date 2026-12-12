import { describe, expect, test } from "bun:test";
import type { ReadResult } from "../../../../src/workspace/storage/file-access.ts";
import {
  clearCopies,
  compareWithCopy,
  type CopyStore,
  copyUsage,
  FileCopies,
  readStoredCopy,
  type StoredCopy,
} from "../../../../src/workspace/storage/file-copies.ts";

/** A store that keeps copies in memory, and fails as asked. */
interface FakeStore extends CopyStore {
  /** What is stored, by the id of its tab. */
  readonly items: Map<string, unknown>;
  /** The error the next writes throw, or null to let them work. */
  writeError: Error | null;
  /** Whether reads throw, as from a database that can't be opened. */
  readsFail: boolean;
}

/**
 * Makes a store that keeps copies in memory.
 *
 * @param items - What is stored at first.
 * @returns The store.
 */
function fakeStore(items: Record<string, unknown> = {}): FakeStore {
  const store: FakeStore = {
    items: new Map(Object.entries(items)),
    writeError: null,
    readsFail: false,
    get: (id) => (store.readsFail ? Promise.reject(new Error("closed")) : Promise.resolve(store.items.get(id))),
    put: (id, copy) => {
      if (store.writeError) return Promise.reject(store.writeError);
      store.items.set(id, copy);
      return Promise.resolve();
    },
    remove: (ids) => {
      if (store.writeError) return Promise.reject(store.writeError);
      for (const id of ids) store.items.delete(id);
      return Promise.resolve();
    },
    ids: () => (store.readsFail ? Promise.reject(new Error("closed")) : Promise.resolve([...store.items.keys()])),
    all: () => (store.readsFail ? Promise.reject(new Error("closed")) : Promise.resolve([...store.items.values()])),
    clear: () => {
      if (store.writeError) return Promise.reject(store.writeError);
      store.items.clear();
      return Promise.resolve();
    },
  };
  return store;
}

/**
 * Makes the error the browser throws when it has no room left.
 *
 * @returns The error.
 */
const quotaError = (): Error => Object.assign(new Error("full"), { name: "QuotaExceededError" });

const READ: ReadResult = { ok: true, text: "<a/>" };
const UNREADABLE: ReadResult = { ok: false, reason: "unreadable" };
const NEEDS_PERMISSION: ReadResult = { ok: false, reason: "needs-permission" };
const COPY: StoredCopy = { text: "<a/>", savedAt: 1_700_000_000_000 };

describe("compareWithCopy", () => {
  test("shows the file when there is no copy, or the copy has the same text", () => {
    expect(compareWithCopy(undefined, READ)).toBe("file");
    expect(compareWithCopy("<a/>", READ)).toBe("file");
  });

  test("shows the copy when the file has other text now", () => {
    expect(compareWithCopy("<b/>", READ)).toBe("changed");
    expect(compareWithCopy("", READ)).toBe("changed");
    expect(compareWithCopy("<a/>", { ok: true, text: "" })).toBe("changed");
  });

  test("shows the copy when the file can't be read, saying why", () => {
    expect(compareWithCopy("<a/>", UNREADABLE)).toBe("gone");
    expect(compareWithCopy("<a/>", NEEDS_PERMISSION)).toBe("locked");
    expect(compareWithCopy("", UNREADABLE)).toBe("gone");
  });

  test("says why the file can't be read when there is no copy", () => {
    expect(compareWithCopy(undefined, UNREADABLE)).toBe("unreadable");
    expect(compareWithCopy(undefined, NEEDS_PERMISSION)).toBe("needs-permission");
  });
});

describe("readStoredCopy", () => {
  test("reads a valid copy, also of an empty file", () => {
    expect(readStoredCopy(COPY)).toEqual(COPY);
    expect(readStoredCopy({ text: "", savedAt: 0 })).toEqual({ text: "", savedAt: 0 });
    expect(readStoredCopy({ ...COPY, extra: true })).toEqual(COPY);
  });

  test("leaves out what is not a valid copy", () => {
    for (const stored of [
      undefined,
      null,
      "text",
      3,
      [],
      {},
      { text: "a" },
      { savedAt: 1 },
      { text: 5, savedAt: 1 },
      { text: "a", savedAt: "1" },
      { text: "a", savedAt: Number.NaN },
      { text: "a", savedAt: Number.POSITIVE_INFINITY },
    ]) {
      expect(readStoredCopy(stored)).toBeUndefined();
    }
  });
});

describe("FileCopies", () => {
  test("keeps a copy with the time, in place of an earlier one, and reads it back", async () => {
    const store = fakeStore();
    const copies = new FileCopies(store, true, () => 42);
    expect(await copies.keep("a", "<old/>")).toBe("kept");
    expect(await copies.keep("a", "<new/>")).toBe("kept");
    expect(store.items.get("a")).toEqual({ text: "<new/>", savedAt: 42 });
    expect(await copies.load("a")).toEqual({ text: "<new/>", savedAt: 42 });
  });

  test("keeps and reads nothing while off", async () => {
    const store = fakeStore({ a: COPY });
    const copies = new FileCopies(store, false);
    expect(copies.enabled).toBe(false);
    expect(await copies.keep("b", "<b/>")).toBe("off");
    expect(store.items.has("b")).toBe(false);
    expect(await copies.load("a")).toBeUndefined();
  });

  test("says when the browser has no room left, and when the copy could not be kept for another reason", async () => {
    const store = fakeStore();
    const copies = new FileCopies(store, true);
    store.writeError = quotaError();
    expect(await copies.keep("a", "<a/>")).toBe("no-room");
    store.writeError = new Error("broken");
    expect(await copies.keep("a", "<a/>")).toBe("failed");
    expect(store.items.size).toBe(0);
  });

  test("counts a copy that is missing, not valid or can't be read as none", async () => {
    const store = fakeStore({ bad: { text: 1 } });
    const copies = new FileCopies(store, true);
    expect(await copies.load("missing")).toBeUndefined();
    expect(await copies.load("bad")).toBeUndefined();
    store.items.set("a", COPY);
    store.readsFail = true;
    expect(await copies.load("a")).toBeUndefined();
  });

  test("deletes the copies of closed tabs, and ignores errors", async () => {
    const store = fakeStore({ a: COPY, b: COPY, c: COPY });
    const copies = new FileCopies(store, true);
    await copies.forget(["a", "c", "x"]);
    expect([...store.items.keys()]).toEqual(["b"]);
    store.writeError = new Error("broken");
    await copies.forget(["b"]);
  });

  test("keeps only the copies of open tabs", async () => {
    const store = fakeStore({ a: COPY, b: COPY, gone: COPY });
    await new FileCopies(store, true).keepOnly(new Set(["a", "b", "new"]));
    expect([...store.items.keys()]).toEqual(["a", "b"]);
  });

  test("deletes every copy while off, even those of open tabs", async () => {
    const store = fakeStore({ a: COPY, b: COPY });
    await new FileCopies(store, false).keepOnly(new Set(["a"]));
    expect(store.items.size).toBe(0);
  });

  test("deletes every copy when turned off, and keeps them when turned on", async () => {
    const store = fakeStore({ a: COPY });
    const copies = new FileCopies(store, true);
    await copies.setEnabled(true);
    expect(store.items.size).toBe(1);
    await copies.setEnabled(false);
    expect(store.items.size).toBe(0);
    expect(await copies.keep("a", "<a/>")).toBe("off");
    await copies.setEnabled(true);
    expect(await copies.keep("a", "<a/>")).toBe("kept");
  });

  test("never passes on errors of the store when cleaning up", async () => {
    const store = fakeStore({ a: COPY });
    store.readsFail = true;
    await new FileCopies(store, true).keepOnly(new Set());
    store.writeError = new Error("broken");
    await new FileCopies(store, false).keepOnly(new Set());
    await new FileCopies(store, true).setEnabled(false);
    expect(store.items.size).toBe(1);
  });
});

describe("copyUsage and clearCopies", () => {
  test("count the valid copies and their size in bytes", async () => {
    const store = fakeStore({ a: { text: "abc", savedAt: 1 }, b: { text: "äö€", savedAt: 2 }, bad: "x" });
    expect(await copyUsage(store)).toEqual({ files: 2, bytes: 3 + 2 + 2 + 3 });
    expect(await copyUsage(fakeStore())).toEqual({ files: 0, bytes: 0 });
  });

  test("count none when the store can't be read", async () => {
    const store = fakeStore({ a: COPY });
    store.readsFail = true;
    expect(await copyUsage(store)).toEqual({ files: 0, bytes: 0 });
  });

  test("clear every copy, and ignore errors", async () => {
    const store = fakeStore({ a: COPY, b: COPY });
    await clearCopies(store);
    expect(store.items.size).toBe(0);
    store.writeError = new Error("broken");
    await clearCopies(store);
  });
});
