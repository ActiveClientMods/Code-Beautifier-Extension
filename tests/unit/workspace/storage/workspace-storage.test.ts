import { describe, expect, test } from "bun:test"
import { EMPTY_WORKSPACE, type Tab, type TabGroup, type Workspace } from "../../../../src/workspace/state/workspace.ts"
import {
  loadWorkspace,
  MAX_STORED_TABS,
  readWorkspace,
  saveWorkspace,
  storedWorkspace,
} from "../../../../src/workspace/storage/workspace-storage.ts"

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
 * Makes a group named after its id, blue, neither pinned nor collapsed.
 *
 * @param id - The group's id.
 * @param changes - What differs from that.
 * @returns The group.
 */
const group = (id: string, changes: Partial<TabGroup> = {}): TabGroup => ({
  id,
  name: id,
  color: "blue",
  pinned: false,
  collapsed: false,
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
      groups: [],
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

describe("reading groups", () => {
  test("reads back stored groups", () => {
    const workspace: Workspace = {
      tabs: [tab("a", { pinned: true, groupId: "g" }), tab("b", { groupId: "h" }), tab("c")],
      groups: [group("g", { name: "Main", color: "green", pinned: true }), group("h", { collapsed: true })],
      activeId: "c",
    }
    expect(readWorkspace(JSON.parse(JSON.stringify(workspace)))).toEqual(workspace)
  })

  test("leaves out groups that are not valid, and the second of groups with the same id", () => {
    const stored = {
      tabs: [tab("a", { groupId: "g" }), tab("b", { groupId: "x" }), tab("c", { groupId: "" })],
      groups: [null, "g", { ...group("x"), id: 3 }, { ...group("x"), name: 5 }, group("g"), group("g", { name: "G2" })],
      activeId: "a",
    }
    const workspace = readWorkspace(stored)
    expect(workspace.groups).toEqual([group("g")])
    expect(workspace.tabs.map(({ groupId }) => groupId)).toEqual(["g", undefined, undefined])
  })

  test("trims a group's name, gives an unknown colour the first one, and reads flags that are not true as false", () => {
    const stored = {
      tabs: [tab("a", { groupId: "g" })],
      groups: [{ ...group("g"), name: "  Orders ", color: "orange", pinned: "yes", collapsed: 1 }],
    }
    expect(readWorkspace(stored).groups).toEqual([group("g", { name: "Orders" })])
  })

  test("drops groups without tabs, and has none when groups are missing or no list", () => {
    expect(readWorkspace({ tabs: [tab("a")], groups: [group("g")] }).groups).toEqual([])
    expect(readWorkspace({ tabs: [tab("a", { groupId: "g" })] })).toEqual({
      tabs: [tab("a")],
      groups: [],
      activeId: "a",
    })
    expect(readWorkspace({ tabs: [tab("a")], groups: "g" }).groups).toEqual([])
  })

  test("puts a group's tabs next to each other, pinned as their group is", () => {
    const stored = {
      tabs: [tab("a", { groupId: "g" }), tab("b"), tab("c", { groupId: "g", pinned: true })],
      groups: [group("g", { pinned: true })],
    }
    const tabs = readWorkspace(stored).tabs
    expect(tabs.map(({ id, pinned }) => `${id}${pinned ? "*" : ""}`)).toEqual(["a*", "c*", "b"])
  })

  test("brings the first tab that is not hidden to the front when the stored one is gone", () => {
    const stored = {
      tabs: [tab("a", { groupId: "g" }), tab("b")],
      groups: [group("g", { collapsed: true })],
      activeId: "x",
    }
    const workspace = readWorkspace(stored)
    expect(workspace.activeId).toBe("b")
    expect(workspace.groups[0]?.collapsed).toBe(true)
  })

  test("opens a collapsed group that holds the tab in front", () => {
    const stored = { tabs: [tab("a", { groupId: "g" })], groups: [group("g", { collapsed: true })], activeId: "a" }
    expect(readWorkspace(stored).groups).toEqual([group("g")])
  })
})

/**
 * Makes a tab that compares the files of two tabs side by side.
 *
 * @param id - The tab's id.
 * @param leftId - The tab shown on the left.
 * @param rightId - The tab shown on the right.
 * @returns The tab.
 */
const comparison = (id: string, leftId: string, rightId: string): Tab => ({
  id,
  name: `${leftId}.xml ↔ ${rightId}.xml`,
  location: { kind: "compare", leftId, rightId, layout: "split", text: "formatted" },
  pinned: false,
})

describe("reading comparisons", () => {
  test("reads back stored comparisons", () => {
    const inline: Tab = {
      id: "y",
      name: "b.xml ↔ a.xml",
      label: "Mine",
      location: { kind: "compare", leftId: "b", rightId: "a", layout: "inline", text: "source" },
      pinned: false,
    }
    const workspace: Workspace = {
      tabs: [tab("a"), tab("b"), comparison("x", "a", "b"), inline],
      groups: [],
      activeId: "x",
    }
    expect(readWorkspace(JSON.parse(JSON.stringify(workspace)))).toEqual(workspace)
  })

  test("gives an unknown layout or text the default one", () => {
    const stored = comparison("x", "a", "b")
    const tabs = [tab("a"), tab("b"), { ...stored, location: { ...stored.location, layout: "grid", text: 1 } }]
    expect(readWorkspace({ tabs }).tabs[2]).toEqual(stored)
  })

  test("leaves out comparisons without both files, of a missing tab or of another comparison", () => {
    const stored = {
      tabs: [
        tab("a"),
        tab("b"),
        { ...comparison("x", "a", "b"), location: { kind: "compare", leftId: "a" } },
        comparison("y", "a", "missing"),
        comparison("z", "a", "b"),
        comparison("w", "z", "a"),
      ],
      activeId: "y",
    }
    const workspace = readWorkspace(stored)
    expect(workspace.tabs.map(({ id }) => id)).toEqual(["a", "b", "z"])
    expect(workspace.activeId).toBe("z")
  })
})

describe("storedWorkspace", () => {
  test("leaves out comparisons of tabs that last only while the page is open", () => {
    const workspace: Workspace = {
      tabs: [tab("a"), tab("s", { location: { kind: "session" } }), comparison("x", "a", "s")],
      groups: [],
      activeId: "x",
    }
    expect(storedWorkspace(workspace)).toEqual({ tabs: [tab("a")], groups: [], activeId: "a" })
  })

  test("leaves out tabs that last only while the page is open", () => {
    const workspace: Workspace = {
      tabs: [tab("a"), tab("s", { location: { kind: "session" } })],
      groups: [],
      activeId: "a",
    }
    expect(storedWorkspace(workspace)).toEqual({ tabs: [tab("a")], groups: [], activeId: "a" })
  })

  test("drops a group whose tabs all last only while the page is open", () => {
    const workspace: Workspace = {
      tabs: [tab("a"), tab("s", { location: { kind: "session" }, groupId: "g" })],
      groups: [group("g")],
      activeId: "a",
    }
    expect(storedWorkspace(workspace).groups).toEqual([])
  })

  test("brings a tab that is not hidden to the front when the one in front is not stored", () => {
    const workspace: Workspace = {
      tabs: [tab("a", { groupId: "g" }), tab("s", { location: { kind: "session" } }), tab("b")],
      groups: [group("g", { collapsed: true })],
      activeId: "s",
    }
    const stored = storedWorkspace(workspace)
    expect(stored.activeId).toBe("b")
    expect(stored.groups).toEqual([group("g", { collapsed: true })])
  })

  test("brings the first stored tab to the front when the one in front is not stored", () => {
    const workspace: Workspace = {
      tabs: [tab("a"), tab("s", { location: { kind: "session" } })],
      groups: [],
      activeId: "s",
    }
    expect(storedWorkspace(workspace).activeId).toBe("a")
    expect(storedWorkspace({ tabs: [tab("s", { location: { kind: "session" } })], groups: [], activeId: "s" })).toEqual(
      EMPTY_WORKSPACE,
    )
  })
})

describe("loading and saving", () => {
  test("loads what was saved", async () => {
    await withStorage({}, async () => {
      const workspace: Workspace = { tabs: [tab("a"), tab("b")], groups: [], activeId: "b" }
      await saveWorkspace(workspace)
      expect(await loadWorkspace()).toEqual(workspace)
    })
  })

  test("keeps the last of quick saves in a row", async () => {
    await withStorage({}, async (items) => {
      const first: Workspace = { tabs: [tab("a")], groups: [], activeId: "a" }
      const second: Workspace = { tabs: [tab("a"), tab("b")], groups: [], activeId: "b" }
      const third: Workspace = { tabs: [tab("b")], groups: [], activeId: "b" }
      await Promise.all([saveWorkspace(first), saveWorkspace(second), saveWorkspace(third)])
      expect(readWorkspace(items()["workspace"])).toEqual(third)
    })
  })

  test("loads an empty workspace when storage cannot be read", async () => {
    expect(await loadWorkspace()).toEqual(EMPTY_WORKSPACE)
  })
})
