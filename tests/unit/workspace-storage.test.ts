import { describe, expect, test } from "bun:test"
import { EMPTY_WORKSPACE, type Tab, type Workspace } from "../../src/workspace/state.ts"
import {
  loadWorkspace,
  MAX_STORED_TABS,
  readWorkspace,
  saveWorkspace,
  storedWorkspace,
} from "../../src/workspace/workspace-storage.ts"

/**
 * Makes a tab of a file in `C:\data`.
 *
 * @param id - The tab's id.
 * @param changes - What differs from that.
 * @returns The tab.
 */
const tab = (id: string, changes: Partial<Tab> = {}): Tab => ({
  id,
  name: `${id}.xml`,
  location: { kind: "url", url: `file:///C:/data/${id}.xml` },
  pinned: false,
  ...changes,
})

/**
 * Runs a test with a fake `chrome.storage.local` whose calls answer a little later.
 *
 * @param stored - What is stored at first.
 * @param run - The test, given what is stored at each moment.
 * @returns A promise that settles when the test is done.
 */
async function withStorage(
  stored: Record<string, unknown>,
  run: (items: () => Record<string, unknown>) => Promise<void>,
): Promise<void> {
  let items = { ...stored }
  const later = <T>(value: () => T): Promise<T> =>
    new Promise((resolve) =>
      setTimeout(() => {
        resolve(value())
      }, 5),
    )
  const local = {
    get: () => later(() => ({ ...items })),
    set: (changes: Record<string, unknown>) =>
      later(() => {
        items = { ...items, ...changes }
      }),
  }
  Object.assign(globalThis, { chrome: { storage: { local } } })
  try {
    await run(() => items)
  } finally {
    Reflect.deleteProperty(globalThis, "chrome")
  }
}

describe("readWorkspace", () => {
  test("reads back what was stored", () => {
    const workspace: Workspace = {
      tabs: [
        tab("p", { pinned: true, label: "Main order" }),
        tab("a"),
        tab("b", { location: { kind: "handle", key: "handle-1" } }),
      ],
      activeId: "a",
    }
    expect(readWorkspace(JSON.parse(JSON.stringify(workspace)))).toEqual(workspace)
  })

  test("is empty for what is missing, from an older version or not a workspace", () => {
    for (const stored of [undefined, null, "tabs", 3, [], {}, { tabs: "a" }, { tabs: null }]) {
      expect(readWorkspace(stored)).toEqual(EMPTY_WORKSPACE)
    }
  })

  test("leaves out tabs that are not valid", () => {
    const stored = {
      tabs: [
        tab("a"),
        null,
        "b",
        { ...tab("c"), id: 3 },
        { ...tab("d"), id: "" },
        { ...tab("e"), name: "" },
        { ...tab("f"), location: { kind: "url", url: "https://example.com/f.xml" } },
        { ...tab("g"), location: { kind: "url" } },
        { ...tab("h"), location: { kind: "handle", key: "" } },
        { ...tab("i"), location: { kind: "session" } },
        { ...tab("j"), location: "file:///C:/j.xml" },
        tab("k"),
      ],
      activeId: "k",
    }
    const workspace = readWorkspace(stored)
    expect(workspace.tabs.map(({ id }) => id)).toEqual(["a", "k"])
    expect(workspace.activeId).toBe("k")
  })

  test("keeps the first of tabs with the same id", () => {
    const workspace = readWorkspace({ tabs: [tab("a"), tab("a", { name: "other.xml" })], activeId: "a" })
    expect(workspace.tabs).toEqual([tab("a")])
  })

  test("moves pinned tabs in front of the others and keeps their order", () => {
    const stored = { tabs: [tab("a"), tab("p", { pinned: true }), tab("b"), tab("q", { pinned: true })] }
    expect(readWorkspace(stored).tabs.map(({ id }) => id)).toEqual(["p", "q", "a", "b"])
  })

  test("reads a pinned flag that is not true as not pinned", () => {
    expect(readWorkspace({ tabs: [{ ...tab("a"), pinned: "yes" }] }).tabs[0]?.pinned).toBe(false)
  })

  test("drops a name of its own that is empty or no text, and trims it", () => {
    const stored = {
      tabs: [
        { ...tab("a"), label: "  " },
        { ...tab("b"), label: 5 },
        { ...tab("c"), label: " C " },
      ],
    }
    expect(readWorkspace(stored).tabs.map(({ label }) => label)).toEqual([undefined, undefined, "C"])
  })

  test("brings the first tab to the front when the stored one is gone or not valid", () => {
    expect(readWorkspace({ tabs: [tab("a"), tab("b")], activeId: "x" }).activeId).toBe("a")
    expect(readWorkspace({ tabs: [tab("a")], activeId: 1 }).activeId).toBe("a")
    expect(readWorkspace({ tabs: [], activeId: "a" }).activeId).toBeNull()
  })

  test("keeps at most the allowed number of tabs", () => {
    const tabs = Array.from({ length: MAX_STORED_TABS + 10 }, (_, index) => tab(String(index)))
    expect(readWorkspace({ tabs }).tabs).toHaveLength(MAX_STORED_TABS)
  })
})

describe("storedWorkspace", () => {
  test("leaves out tabs that last only while the page is open", () => {
    const workspace: Workspace = { tabs: [tab("a"), tab("s", { location: { kind: "session" } })], activeId: "a" }
    expect(storedWorkspace(workspace)).toEqual({ tabs: [tab("a")], activeId: "a" })
  })

  test("brings the first stored tab to the front when the one in front is not stored", () => {
    const workspace: Workspace = { tabs: [tab("a"), tab("s", { location: { kind: "session" } })], activeId: "s" }
    expect(storedWorkspace(workspace).activeId).toBe("a")
    expect(storedWorkspace({ tabs: [tab("s", { location: { kind: "session" } })], activeId: "s" })).toEqual(
      EMPTY_WORKSPACE,
    )
  })
})

describe("loading and saving", () => {
  test("loads what was saved", async () => {
    await withStorage({}, async () => {
      const workspace: Workspace = { tabs: [tab("a"), tab("b")], activeId: "b" }
      await saveWorkspace(workspace)
      expect(await loadWorkspace()).toEqual(workspace)
    })
  })

  test("keeps the last of quick saves in a row", async () => {
    await withStorage({}, async (items) => {
      const first: Workspace = { tabs: [tab("a")], activeId: "a" }
      const second: Workspace = { tabs: [tab("a"), tab("b")], activeId: "b" }
      const third: Workspace = { tabs: [tab("b")], activeId: "b" }
      await Promise.all([saveWorkspace(first), saveWorkspace(second), saveWorkspace(third)])
      expect(readWorkspace(items()["workspace"])).toEqual(third)
    })
  })

  test("loads an empty workspace when storage cannot be read", async () => {
    expect(await loadWorkspace()).toEqual(EMPTY_WORKSPACE)
  })
})
