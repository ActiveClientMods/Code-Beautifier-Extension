import { describe, expect, test } from "bun:test"
import {
  activateTab,
  closeOtherTabs,
  closeTab,
  closeTabsToTheRight,
  EMPTY_WORKSPACE,
  moveTab,
  openTab,
  renameTab,
  replaceFile,
  setPinned,
  type Tab,
  tabLabels,
  tabsAt,
  type Workspace,
} from "../../src/workspace/state.ts"

/**
 * Makes a tab of a file in `C:\data`.
 *
 * @param id - The tab's id, which is also the file's name without `.xml`.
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
 * Makes a workspace with tabs, the first one in front.
 *
 * @param tabs - The tabs, or the ids of unpinned tabs. Pinned tabs must come first.
 * @returns The workspace.
 */
const workspaceOf = (...tabs: (Tab | string)[]): Workspace => {
  const all = tabs.map((each) => (typeof each === "string" ? tab(each) : each))
  return { tabs: all, activeId: all[0]?.id ?? null }
}

/**
 * Returns the ids of the tabs in order.
 *
 * @param workspace - The workspace.
 * @returns The ids.
 */
const ids = (workspace: Workspace): string[] => workspace.tabs.map(({ id }) => id)

describe("openTab", () => {
  test("adds a tab at the end and brings it to the front", () => {
    const opened = openTab(workspaceOf("a", "b"), tab("c"))
    expect(ids(opened)).toEqual(["a", "b", "c"])
    expect(opened.activeId).toBe("c")
  })

  test("can leave the tab in front where it is, except when there was none", () => {
    expect(openTab(workspaceOf("a"), tab("b"), false).activeId).toBe("a")
    expect(openTab(EMPTY_WORKSPACE, tab("a"), false).activeId).toBe("a")
  })

  test("puts a pinned tab after the other pinned tabs", () => {
    const opened = openTab(workspaceOf(tab("p", { pinned: true }), "a"), tab("q", { pinned: true }))
    expect(ids(opened)).toEqual(["p", "q", "a"])
  })

  test("does not add a tab with the same id again, but brings it to the front", () => {
    const workspace = workspaceOf("a", "b")
    expect(ids(openTab(workspace, tab("b")))).toEqual(["a", "b"])
    expect(openTab(workspace, tab("b")).activeId).toBe("b")
    expect(openTab(workspace, tab("b"), false)).toBe(workspace)
  })
})

describe("activateTab", () => {
  test("brings a tab to the front", () => {
    expect(activateTab(workspaceOf("a", "b"), "b").activeId).toBe("b")
  })

  test("changes nothing for a tab that is already in front or does not exist", () => {
    const workspace = workspaceOf("a", "b")
    expect(activateTab(workspace, "a")).toBe(workspace)
    expect(activateTab(workspace, "x")).toBe(workspace)
  })
})

describe("closeTab", () => {
  test("brings the tab to the right to the front, or else the one to the left", () => {
    const workspace = activateTab(workspaceOf("a", "b", "c"), "b")
    expect(closeTab(workspace, "b").activeId).toBe("c")
    const last = activateTab(workspace, "c")
    expect(closeTab(last, "c").activeId).toBe("b")
  })

  test("keeps the tab in front when another one closes", () => {
    const closed = closeTab(workspaceOf("a", "b", "c"), "c")
    expect(ids(closed)).toEqual(["a", "b"])
    expect(closed.activeId).toBe("a")
  })

  test("leaves no tab in front when the last one closes", () => {
    expect(closeTab(workspaceOf("a"), "a")).toEqual(EMPTY_WORKSPACE)
  })

  test("changes nothing for a tab that does not exist", () => {
    const workspace = workspaceOf("a")
    expect(closeTab(workspace, "x")).toBe(workspace)
    expect(closeTab(EMPTY_WORKSPACE, "x")).toBe(EMPTY_WORKSPACE)
  })
})

describe("closeOtherTabs", () => {
  test("keeps the pinned tabs and the one, and brings it to the front", () => {
    const closed = closeOtherTabs(workspaceOf(tab("p", { pinned: true }), "a", "b", "c"), "b")
    expect(ids(closed)).toEqual(["p", "b"])
    expect(closed.activeId).toBe("b")
  })

  test("changes nothing for a tab that does not exist", () => {
    const workspace = workspaceOf("a", "b")
    expect(closeOtherTabs(workspace, "x")).toBe(workspace)
  })
})

describe("closeTabsToTheRight", () => {
  test("closes the tabs to the right that are not pinned", () => {
    const workspace = workspaceOf(tab("p", { pinned: true }), tab("q", { pinned: true }), "a", "b")
    expect(ids(closeTabsToTheRight(workspace, "p"))).toEqual(["p", "q"])
    expect(ids(closeTabsToTheRight(workspace, "a"))).toEqual(["p", "q", "a"])
  })

  test("brings the tab to the front when the one in front was closed", () => {
    const workspace = activateTab(workspaceOf("a", "b", "c"), "c")
    expect(closeTabsToTheRight(workspace, "a").activeId).toBe("a")
    expect(closeTabsToTheRight(activateTab(workspace, "b"), "b").activeId).toBe("b")
  })

  test("keeps the tab in front when it is not closed", () => {
    const workspace = workspaceOf("a", "b", "c")
    expect(closeTabsToTheRight(workspace, "b").activeId).toBe("a")
  })

  test("changes nothing for the last tab or a tab that does not exist", () => {
    const workspace = workspaceOf("a", "b")
    expect(closeTabsToTheRight(workspace, "b")).toBe(workspace)
    expect(closeTabsToTheRight(workspace, "x")).toBe(workspace)
  })
})

describe("setPinned", () => {
  test("moves a pinned tab to the end of the pinned tabs", () => {
    const pinned = setPinned(workspaceOf(tab("p", { pinned: true }), "a", "b"), "b", true)
    expect(ids(pinned)).toEqual(["p", "b", "a"])
    expect(pinned.tabs[1]?.pinned).toBe(true)
  })

  test("moves an unpinned tab to the start of the others", () => {
    const workspace = workspaceOf(tab("p", { pinned: true }), tab("q", { pinned: true }), "a")
    const unpinned = setPinned(workspace, "p", false)
    expect(ids(unpinned)).toEqual(["q", "p", "a"])
    expect(unpinned.tabs.map(({ pinned }) => pinned)).toEqual([true, false, false])
  })

  test("keeps the tab in front", () => {
    const workspace = activateTab(workspaceOf("a", "b"), "b")
    expect(setPinned(workspace, "b", true).activeId).toBe("b")
  })

  test("changes nothing when the tab already is as asked or does not exist", () => {
    const workspace = workspaceOf(tab("p", { pinned: true }), "a")
    expect(setPinned(workspace, "p", true)).toBe(workspace)
    expect(setPinned(workspace, "a", false)).toBe(workspace)
    expect(setPinned(workspace, "x", true)).toBe(workspace)
  })
})

describe("moveTab", () => {
  const workspace = workspaceOf(tab("p", { pinned: true }), tab("q", { pinned: true }), "a", "b", "c")

  test("moves a tab within its section", () => {
    expect(ids(moveTab(workspace, "c", 2))).toEqual(["p", "q", "c", "a", "b"])
    expect(ids(moveTab(workspace, "a", 4))).toEqual(["p", "q", "b", "c", "a"])
    expect(ids(moveTab(workspace, "q", 0))).toEqual(["q", "p", "a", "b", "c"])
  })

  test("keeps a tab in its own section", () => {
    expect(ids(moveTab(workspace, "a", 0))).toEqual(ids(workspace))
    expect(ids(moveTab(workspace, "b", 0))).toEqual(["p", "q", "b", "a", "c"])
    expect(ids(moveTab(workspace, "p", 4))).toEqual(["q", "p", "a", "b", "c"])
    expect(ids(moveTab(workspace, "a", 99))).toEqual(["p", "q", "b", "c", "a"])
    expect(ids(moveTab(workspace, "a", -5))).toEqual(ids(workspace))
  })

  test("drops the fraction of a place", () => {
    expect(ids(moveTab(workspace, "c", 2.9))).toEqual(["p", "q", "c", "a", "b"])
  })

  test("changes nothing for a place that is no number, the same place or a tab that does not exist", () => {
    expect(moveTab(workspace, "a", Number.NaN)).toBe(workspace)
    expect(moveTab(workspace, "a", 2)).toBe(workspace)
    expect(moveTab(workspace, "x", 0)).toBe(workspace)
  })
})

describe("renameTab", () => {
  test("gives a tab a name of its own without spaces around it", () => {
    expect(renameTab(workspaceOf("a"), "a", "  Order 1 ").tabs[0]?.label).toBe("Order 1")
  })

  test("goes back to the file's name for an empty name or the file's own name", () => {
    const renamed = renameTab(workspaceOf("a"), "a", "Order 1")
    expect(renameTab(renamed, "a", "   ").tabs[0]?.label).toBeUndefined()
    expect(renameTab(renamed, "a", "a.xml").tabs[0]?.label).toBeUndefined()
  })

  test("changes nothing when the name stays or the tab does not exist", () => {
    const workspace = workspaceOf("a")
    expect(renameTab(workspace, "a", "a.xml")).toBe(workspace)
    expect(renameTab(workspace, "a", "")).toBe(workspace)
    expect(renameTab(workspace, "x", "Order")).toBe(workspace)
  })
})

describe("replaceFile", () => {
  test("points a tab at another file and keeps its place, pin and name", () => {
    const workspace = workspaceOf(tab("p", { pinned: true, label: "Order" }), "a")
    const replaced = replaceFile(workspace, "p", "new.xml", { kind: "handle", key: "k" })
    expect(replaced.tabs[0]).toEqual({
      id: "p",
      name: "new.xml",
      label: "Order",
      location: { kind: "handle", key: "k" },
      pinned: true,
    })
    expect(replaced.tabs[1]).toBe(workspace.tabs[1])
    expect(replaced.activeId).toBe(workspace.activeId)
  })

  test("changes nothing for a tab that does not exist", () => {
    const workspace = workspaceOf("a")
    expect(replaceFile(workspace, "x", "new.xml", { kind: "session" })).toBe(workspace)
  })
})

describe("tabsAt", () => {
  test("finds the tabs of a file by its address", () => {
    const workspace = workspaceOf("a", tab("b", { location: { kind: "url", url: "file:///C:/data/a.xml" } }), "c")
    expect(tabsAt(workspace, "file:///C:/data/a.xml").map(({ id }) => id)).toEqual(["a", "b"])
    expect(tabsAt(workspace, "file:///C:/data/x.xml")).toEqual([])
  })
})

describe("tabLabels", () => {
  /**
   * Makes a tab of a file at an address.
   *
   * @param id - The tab's id.
   * @param url - The file's address.
   * @returns The tab.
   */
  const at = (id: string, url: string): Tab => ({
    id,
    name: decodeURIComponent(url.split("/").at(-1) ?? ""),
    location: { kind: "url", url },
    pinned: false,
  })

  test("shows each file's name when the names differ", () => {
    expect([...tabLabels([tab("a"), tab("b")]).values()]).toEqual(["a.xml", "b.xml"])
  })

  test("adds the folder to names that are the same", () => {
    const labels = tabLabels([
      at("1", "file:///C:/Users/me/AppData/Local/Temp/A9_1/invoice.xml"),
      at("2", "file:///C:/Users/me/AppData/Local/Temp/A9_2/invoice.xml"),
      at("3", "file:///C:/orders/other.xml"),
    ])
    expect([...labels.values()]).toEqual(["invoice.xml · A9_1", "invoice.xml · A9_2", "other.xml"])
  })

  test("decodes the folder and names a drive's root by its letter", () => {
    const labels = tabLabels([at("1", "file:///C:/my%20files/a.xml"), at("2", "file:///D:/a.xml")])
    expect([...labels.values()]).toEqual(["a.xml · my files", "a.xml · D:"])
  })

  test("numbers tabs whose names are still the same", () => {
    const labels = tabLabels([
      at("1", "file:///C:/Temp/invoice.xml"),
      at("2", "file:///C:/Temp/invoice.xml"),
      tab("3", { name: "invoice.xml", location: { kind: "session" } }),
      tab("4", { name: "invoice.xml", location: { kind: "handle", key: "k" } }),
    ])
    expect([...labels.values()]).toEqual([
      "invoice.xml · Temp",
      "invoice.xml · Temp (2)",
      "invoice.xml",
      "invoice.xml (2)",
    ])
  })

  test("shows the name a tab was given, numbered when two are the same", () => {
    const labels = tabLabels([tab("a", { label: "Order" }), tab("b", { label: "Order" }), tab("c")])
    expect([...labels.values()]).toEqual(["Order", "Order (2)", "c.xml"])
  })

  test("returns nothing for no tabs", () => {
    expect(tabLabels([]).size).toBe(0)
  })
})

describe("the rules every workspace keeps", () => {
  /**
   * Returns pseudo-random numbers from a fixed seed, so a failure can be repeated.
   *
   * @param seed - The seed.
   * @returns A function that returns the next number, from 0 up to 1.
   */
  function randomFrom(seed: number): () => number {
    let state = seed
    return () => {
      state = (state * 1_103_515_245 + 12_345) % 2 ** 31
      return state / 2 ** 31
    }
  }

  test("pinned tabs come first, ids stay unique and a tab is in front whenever there are tabs", () => {
    const random = randomFrom(7)
    const pick = (workspace: Workspace): string =>
      workspace.tabs[Math.floor(random() * (workspace.tabs.length + 1))]?.id ?? "missing"
    let workspace = EMPTY_WORKSPACE
    let next = 0
    for (let step = 0; step < 2000; step++) {
      const choice = Math.floor(random() * 8)
      if (choice === 0) workspace = openTab(workspace, tab(String(next++), { pinned: random() < 0.3 }), random() < 0.5)
      else if (choice === 1) workspace = closeTab(workspace, pick(workspace))
      else if (choice === 2) workspace = closeOtherTabs(workspace, pick(workspace))
      else if (choice === 3) workspace = closeTabsToTheRight(workspace, pick(workspace))
      else if (choice === 4) workspace = setPinned(workspace, pick(workspace), random() < 0.5)
      else if (choice === 5) workspace = moveTab(workspace, pick(workspace), Math.floor(random() * 12) - 2)
      else if (choice === 6) workspace = activateTab(workspace, pick(workspace))
      else workspace = openTab(workspace, tab(String(next++)))
      const pinned = workspace.tabs.map((each) => each.pinned)
      expect(pinned).toEqual(pinned.toSorted((a, b) => Number(b) - Number(a)))
      expect(new Set(ids(workspace)).size).toBe(workspace.tabs.length)
      if (workspace.tabs.length === 0) expect(workspace.activeId).toBeNull()
      else expect(ids(workspace)).toContain(workspace.activeId ?? "none")
    }
  })
})
