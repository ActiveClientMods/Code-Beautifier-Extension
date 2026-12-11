import { describe, expect, test } from "bun:test"
import { changeComparison, openComparison } from "../../../../src/workspace/state/comparisons.ts"
import {
  addToGroup,
  closeGroup,
  createGroup,
  moveGroup,
  nextGroupNumber,
  removeFromGroup,
  renameGroup,
  setGroupCollapsed,
  setGroupColor,
  setGroupPinned,
  ungroup,
} from "../../../../src/workspace/state/groups.ts"
import { tabLabels } from "../../../../src/workspace/state/labels.ts"
import { repairWorkspace } from "../../../../src/workspace/state/rules.ts"
import {
  activateTab,
  closeOtherTabs,
  closeTab,
  closeTabsToTheRight,
  moveTab,
  openTab,
  renameTab,
  replaceFile,
  setPinned,
} from "../../../../src/workspace/state/tabs.ts"
import {
  EMPTY_WORKSPACE,
  GROUP_COLORS,
  groupById,
  isHidden,
  type Tab,
  tabById,
  type TabGroup,
  tabsAt,
  tabsOfGroup,
  type Workspace,
} from "../../../../src/workspace/state/workspace.ts"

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
  return { tabs: all, groups: [], activeId: all[0]?.id ?? null }
}

/**
 * Returns the ids of the tabs in order.
 *
 * @param workspace - The workspace.
 * @returns The ids.
 */
const ids = (workspace: Workspace): string[] => workspace.tabs.map(({ id }) => id)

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
 * Makes a workspace from short names of tabs: `a` for a tab, `a*` for a pinned one, `a@g` for
 * one in group `g`, and `a*@g` for one in a pinned group. Groups that are not given are made.
 *
 * @param names - The tabs, in order. The first one is in front.
 * @param groups - Groups that differ from those {@link group} makes.
 * @returns The workspace.
 */
function layout(names: readonly string[], groups: readonly TabGroup[] = []): Workspace {
  const tabs = names.map((name) => {
    const [head = "", groupId] = name.split("@")
    const id = head.replace("*", "")
    return tab(id, { pinned: head.endsWith("*"), ...(groupId ? { groupId } : {}) })
  })
  const groupIds = [...new Set(tabs.flatMap((each) => (each.groupId ? [each.groupId] : [])))]
  const all = groupIds.map((id) => {
    const given = groups.find((each) => each.id === id)
    return given ?? group(id, { pinned: tabs.find((each) => each.groupId === id)?.pinned ?? false })
  })
  return { tabs, groups: all, activeId: tabs[0]?.id ?? null }
}

/**
 * Returns the short names of the tabs in order, as {@link layout} takes them.
 *
 * @param workspace - The workspace.
 * @returns The short names.
 */
const placed = (workspace: Workspace): string[] =>
  workspace.tabs.map(({ id, pinned, groupId }) => `${id}${pinned ? "*" : ""}${groupId ? `@${groupId}` : ""}`)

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

  test("adds a tab in no group", () => {
    const opened = openTab(layout(["a@g"]), tab("b", { groupId: "g" }))
    expect(placed(opened)).toEqual(["a@g", "b"])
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

describe("finding groups", () => {
  test("finds a group, its tabs and whether they are hidden", () => {
    const workspace = layout(["a@g", "b@g", "c@h", "d"], [group("h", { collapsed: true })])
    expect(groupById(workspace, "g")?.name).toBe("g")
    expect(groupById(workspace, "x")).toBeUndefined()
    expect(ids({ ...workspace, tabs: tabsOfGroup(workspace, "g") })).toEqual(["a", "b"])
    expect(tabsOfGroup(workspace, "x")).toEqual([])
    expect(workspace.tabs.map((each) => isHidden(workspace, each))).toEqual([false, false, true, false])
  })
})

describe("createGroup", () => {
  test("puts a tab in a new group with the name trimmed and the first colour", () => {
    const grouped = createGroup(layout(["a", "b", "c"]), "b", "g", "  Orders ")
    expect(placed(grouped)).toEqual(["a", "b@g", "c"])
    expect(grouped.groups).toEqual([{ id: "g", name: "Orders", color: "blue", pinned: false, collapsed: false }])
  })

  test("takes the first colour no other group has, and starts over when all are taken", () => {
    const red = layout(["a@r", "b"], [group("r", { color: "blue" })])
    expect(groupById(createGroup(red, "b", "g", "G"), "g")?.color).toBe("red")
    const full = layout(
      GROUP_COLORS.map((color) => `${color}@${color}`).concat("x"),
      GROUP_COLORS.map((color) => group(color, { color })),
    )
    expect(groupById(createGroup(full, "x", "g", "G"), "g")?.color).toBe("blue")
  })

  test("makes a pinned group of a pinned tab", () => {
    const grouped = createGroup(layout(["p*", "a"]), "p", "g", "G")
    expect(placed(grouped)).toEqual(["p*@g", "a"])
    expect(groupById(grouped, "g")?.pinned).toBe(true)
  })

  test("takes a tab out of its group first, and puts it after that group", () => {
    const grouped = createGroup(layout(["a@h", "b@h", "c@h", "d"]), "b", "g", "G")
    expect(placed(grouped)).toEqual(["a@h", "c@h", "b@g", "d"])
  })

  test("drops the group the tab leaves when it was its last tab", () => {
    const grouped = createGroup(layout(["a@h", "b"]), "a", "g", "G")
    expect(grouped.groups.map(({ id, color }) => `${id} ${color}`)).toEqual(["g blue"])
  })

  test("changes nothing for a tab that does not exist or a group id in use", () => {
    const workspace = layout(["a@g", "b"])
    expect(createGroup(workspace, "x", "h", "H")).toBe(workspace)
    expect(createGroup(workspace, "b", "g", "G")).toBe(workspace)
  })
})

describe("addToGroup", () => {
  test("adds a tab after the group's other tabs", () => {
    expect(placed(addToGroup(layout(["a@g", "b@g", "c", "d"]), "d", "g"))).toEqual(["a@g", "b@g", "d@g", "c"])
    expect(placed(addToGroup(layout(["a", "b@g"]), "a", "g"))).toEqual(["b@g", "a@g"])
  })

  test("pins or unpins the tab as its group is", () => {
    expect(placed(addToGroup(layout(["p*", "a@g"]), "p", "g"))).toEqual(["a@g", "p@g"])
    expect(placed(addToGroup(layout(["a*@g", "b"]), "b", "g"))).toEqual(["a*@g", "b*@g"])
  })

  test("takes the tab out of its own group, which goes when it is empty", () => {
    const moved = addToGroup(layout(["a@h", "b@g"]), "a", "g")
    expect(placed(moved)).toEqual(["b@g", "a@g"])
    expect(moved.groups.map(({ id }) => id)).toEqual(["g"])
  })

  test("opens a collapsed group when the tab in front joins it", () => {
    const workspace = layout(["a", "b@g"], [group("g", { collapsed: true })])
    expect(groupById(addToGroup(workspace, "a", "g"), "g")?.collapsed).toBe(false)
  })

  test("changes nothing for a tab or group that does not exist, or a tab already in the group", () => {
    const workspace = layout(["a@g", "b"])
    expect(addToGroup(workspace, "x", "g")).toBe(workspace)
    expect(addToGroup(workspace, "b", "x")).toBe(workspace)
    expect(addToGroup(workspace, "a", "g")).toBe(workspace)
  })
})

describe("removeFromGroup", () => {
  test("puts a tab from the middle of a group after the group", () => {
    expect(placed(removeFromGroup(layout(["a@g", "b@g", "c@g", "d"]), "b"))).toEqual(["a@g", "c@g", "b", "d"])
  })

  test("keeps the tab of a pinned group pinned, with the pinned tabs", () => {
    expect(placed(removeFromGroup(layout(["a*@g", "b*@g", "c"]), "a"))).toEqual(["b*@g", "a*", "c"])
  })

  test("leaves the group's last tab where it is, and drops the group", () => {
    const removed = removeFromGroup(layout(["a", "b@g", "c"]), "b")
    expect(placed(removed)).toEqual(["a", "b", "c"])
    expect(removed.groups).toEqual([])
  })

  test("changes nothing for a tab in no group or one that does not exist", () => {
    const workspace = layout(["a@g", "b"])
    expect(removeFromGroup(workspace, "b")).toBe(workspace)
    expect(removeFromGroup(workspace, "x")).toBe(workspace)
  })
})

describe("ungroup", () => {
  test("ends a group, and its tabs stay where they are and show again", () => {
    const workspace = layout(["a", "b@g", "c@g"], [group("g", { collapsed: true })])
    const ended = ungroup(workspace, "g")
    expect(placed(ended)).toEqual(["a", "b", "c"])
    expect(ended.groups).toEqual([])
    expect(ended.tabs.some((each) => isHidden(ended, each))).toBe(false)
  })

  test("keeps the tabs of a pinned group pinned", () => {
    expect(placed(ungroup(layout(["a*@g", "b"]), "g"))).toEqual(["a*", "b"])
  })

  test("changes nothing for a group that does not exist", () => {
    const workspace = layout(["a@g"])
    expect(ungroup(workspace, "x")).toBe(workspace)
  })
})

describe("closeGroup", () => {
  test("closes a group with its tabs, pinned or not", () => {
    const closed = closeGroup(layout(["a*@g", "b*@g", "c"]), "g")
    expect(placed(closed)).toEqual(["c"])
    expect(closed.groups).toEqual([])
    expect(closed.activeId).toBe("c")
  })

  test("brings the tab to the right of the group to the front, or else the one to the left", () => {
    expect(closeGroup({ ...layout(["p*", "a@g", "b@g", "c"]), activeId: "b" }, "g").activeId).toBe("c")
    expect(closeGroup({ ...layout(["p*", "q*", "a@g", "b@g"]), activeId: "a" }, "g").activeId).toBe("q")
  })

  test("keeps the tab in front when it is not in the group", () => {
    expect(closeGroup(layout(["a", "b@g"]), "g").activeId).toBe("a")
  })

  test("brings a tab to the front that is not hidden in a collapsed group", () => {
    const workspace = layout(["a@g", "b@h", "c@h", "d"], [group("h", { collapsed: true })])
    const closed = closeGroup(workspace, "g")
    expect(closed.activeId).toBe("d")
    expect(groupById(closed, "h")?.collapsed).toBe(true)
  })

  test("leaves no tab in front when every tab was in the group", () => {
    expect(closeGroup(layout(["a@g", "b@g"]), "g")).toEqual(EMPTY_WORKSPACE)
  })

  test("changes nothing for a group that does not exist", () => {
    const workspace = layout(["a@g"])
    expect(closeGroup(workspace, "x")).toBe(workspace)
  })
})

describe("renameGroup and setGroupColor", () => {
  test("gives a group a name without spaces around it, and another colour", () => {
    expect(groupById(renameGroup(layout(["a@g"]), "g", "  Orders  "), "g")?.name).toBe("Orders")
    expect(groupById(setGroupColor(layout(["a@g"]), "g", "pink"), "g")?.color).toBe("pink")
  })

  test("keeps the old name for an empty one", () => {
    const workspace = layout(["a@g"])
    expect(renameGroup(workspace, "g", "   ")).toBe(workspace)
  })

  test("changes nothing when the name or colour stays, or the group does not exist", () => {
    const workspace = layout(["a@g"])
    expect(renameGroup(workspace, "g", "g")).toBe(workspace)
    expect(renameGroup(workspace, "x", "X")).toBe(workspace)
    expect(setGroupColor(workspace, "g", "blue")).toBe(workspace)
    expect(setGroupColor(workspace, "x", "red")).toBe(workspace)
  })
})

describe("setGroupCollapsed", () => {
  test("collapses a group and opens it again", () => {
    const collapsed = setGroupCollapsed(layout(["a", "b@g"]), "g", true)
    expect(groupById(collapsed, "g")?.collapsed).toBe(true)
    expect(collapsed.activeId).toBe("a")
    expect(groupById(setGroupCollapsed(collapsed, "g", false), "g")?.collapsed).toBe(false)
  })

  test("brings the nearest tab outside the group to the front when the tab in front is in it", () => {
    expect(setGroupCollapsed({ ...layout(["a", "b@g", "c@g", "d"]), activeId: "b" }, "g", true).activeId).toBe("d")
    expect(setGroupCollapsed({ ...layout(["a", "b@g", "c@g"]), activeId: "c" }, "g", true).activeId).toBe("a")
  })

  test("passes over tabs hidden in other collapsed groups", () => {
    const workspace = { ...layout(["a", "b@g", "c@h", "d"], [group("h", { collapsed: true })]), activeId: "b" }
    expect(setGroupCollapsed(workspace, "g", true).activeId).toBe("d")
  })

  test("can't collapse the group of the tab in front when every tab is in it", () => {
    const workspace = layout(["a@g", "b@g"])
    expect(setGroupCollapsed(workspace, "g", true)).toBe(workspace)
  })

  test("opens the group again when one of its tabs comes to the front", () => {
    const workspace = layout(["a", "b@g"], [group("g", { collapsed: true })])
    expect(groupById(activateTab(workspace, "b"), "g")?.collapsed).toBe(false)
  })

  test("changes nothing when the group already is as asked or does not exist", () => {
    const workspace = layout(["a", "b@g"])
    expect(setGroupCollapsed(workspace, "g", false)).toBe(workspace)
    expect(setGroupCollapsed(workspace, "x", true)).toBe(workspace)
  })
})

describe("setGroupPinned", () => {
  test("pins a group's tabs and moves them to the end of the pinned tabs", () => {
    const pinned = setGroupPinned(layout(["p*", "a", "b@g", "c@g", "d"]), "g", true)
    expect(placed(pinned)).toEqual(["p*", "b*@g", "c*@g", "a", "d"])
    expect(groupById(pinned, "g")?.pinned).toBe(true)
  })

  test("keeps the tab in front when the group holding it is pinned", () => {
    const workspace = { ...layout(["a", "b@g", "c@g"]), activeId: "c" }
    expect(setGroupPinned(workspace, "g", true).activeId).toBe("c")
  })

  test("unpins a group's tabs and moves them to the start of the others", () => {
    expect(placed(setGroupPinned(layout(["p*", "a*@g", "b*@g", "c"]), "g", false))).toEqual(["p*", "a@g", "b@g", "c"])
  })

  test("changes nothing when the group already is as asked or does not exist", () => {
    const workspace = layout(["a@g"])
    expect(setGroupPinned(workspace, "g", false)).toBe(workspace)
    expect(setGroupPinned(workspace, "x", true)).toBe(workspace)
  })
})

describe("moveGroup", () => {
  test("moves a group with its tabs, to the place of its first tab among the others", () => {
    const workspace = layout(["a", "b@g", "c@g", "d", "e"])
    expect(placed(moveGroup(workspace, "g", 2))).toEqual(["a", "d", "b@g", "c@g", "e"])
    expect(placed(moveGroup(workspace, "g", 9))).toEqual(["a", "d", "e", "b@g", "c@g"])
    expect(placed(moveGroup(workspace, "g", 0))).toEqual(["b@g", "c@g", "a", "d", "e"])
  })

  test("keeps a group in its own section", () => {
    expect(placed(moveGroup(layout(["p*", "a", "b@g"]), "g", 0))).toEqual(["p*", "b@g", "a"])
    expect(placed(moveGroup(layout(["a*@g", "p*", "b"]), "g", 5))).toEqual(["p*", "a*@g", "b"])
  })

  test("goes around another group, never into it", () => {
    expect(placed(moveGroup(layout(["a@h", "b@h", "c", "d@g"]), "g", 1))).toEqual(["d@g", "a@h", "b@h", "c"])
    expect(placed(moveGroup(layout(["d@g", "a@h", "b@h", "c"]), "g", 1))).toEqual(["a@h", "b@h", "d@g", "c"])
  })

  test("changes nothing for the same place, a place that is no number or a group that does not exist", () => {
    const workspace = layout(["a", "b@g", "c"])
    expect(moveGroup(workspace, "g", 1)).toBe(workspace)
    expect(moveGroup(workspace, "g", Number.NaN)).toBe(workspace)
    expect(moveGroup(workspace, "x", 0)).toBe(workspace)
  })
})

describe("tabs in groups", () => {
  test("a tab in a group moves only within it", () => {
    const workspace = layout(["a@g", "b@g", "c@g", "d"])
    expect(placed(moveTab(workspace, "a", 3))).toEqual(["b@g", "c@g", "a@g", "d"])
    expect(placed(moveTab(workspace, "c", 0))).toEqual(["c@g", "a@g", "b@g", "d"])
  })

  test("a tab in no group goes around groups", () => {
    const workspace = layout(["a", "b@g", "c@g", "d"])
    expect(placed(moveTab(workspace, "a", 1))).toEqual(["b@g", "c@g", "a", "d"])
    expect(placed(moveTab(workspace, "d", 2))).toEqual(["a", "d", "b@g", "c@g"])
  })

  test("pinning a tab takes it out of its group", () => {
    const pinned = setPinned(layout(["a@g", "b@g", "c"]), "a", true)
    expect(placed(pinned)).toEqual(["a*", "b@g", "c"])
    expect(placed(setPinned(layout(["a@g", "b"]), "a", true))).toEqual(["a*", "b"])
    expect(setPinned(layout(["a@g", "b"]), "a", true).groups).toEqual([])
  })

  test("closing a group's last tab drops the group", () => {
    expect(closeTab(layout(["a", "b@g"]), "b").groups).toEqual([])
  })

  test("closing the tab in front passes over hidden tabs, or opens their group if none is left", () => {
    const hidden = [group("g", { collapsed: true })]
    expect(closeTab(layout(["a", "b@g", "c@g", "d"], hidden), "a").activeId).toBe("d")
    const opened = closeTab(layout(["a", "b@g", "c@g"], hidden), "a")
    expect(opened.activeId).toBe("b")
    expect(groupById(opened, "g")?.collapsed).toBe(false)
  })
})

describe("nextGroupNumber", () => {
  test("is one more than the number of groups", () => {
    expect(nextGroupNumber(EMPTY_WORKSPACE)).toBe(1)
    expect(nextGroupNumber(layout(["a@g", "b@h"], [group("g", { name: "Orders" })]))).toBe(3)
  })

  test("skips numbers that names already end in", () => {
    const workspace = layout(["a@g", "b@h"], [group("g", { name: "Group 1" }), group("h", { name: "Group 3" })])
    expect(nextGroupNumber(workspace)).toBe(4)
  })
})

describe("repairWorkspace", () => {
  test("returns a workspace that keeps the rules as it is", () => {
    const workspace = layout(["p*", "a*@g", "b@h", "c@h", "d"])
    expect(repairWorkspace(workspace)).toBe(workspace)
  })

  test("takes tabs out of groups that do not exist", () => {
    const workspace = layout(["a@g", "b"])
    expect(placed(repairWorkspace({ ...workspace, groups: [] }))).toEqual(["a", "b"])
  })

  test("gives tabs the pin of their group and puts pinned tabs first", () => {
    const workspace = layout(["a", "b@g", "c@g"], [group("g", { pinned: true })])
    expect(placed(repairWorkspace(workspace))).toEqual(["b*@g", "c*@g", "a"])
  })

  test("gathers a group's tabs where its first tab is", () => {
    expect(placed(repairWorkspace(layout(["a@g", "b", "c@g", "d@h", "e", "f@h"])))).toEqual([
      "a@g",
      "c@g",
      "b",
      "d@h",
      "f@h",
      "e",
    ])
  })

  test("drops groups without tabs and opens the group of the tab in front", () => {
    const workspace = layout(["a@g"], [group("g", { collapsed: true })])
    const repaired = repairWorkspace({ ...workspace, groups: [...workspace.groups, group("empty")] })
    expect(repaired.groups).toEqual([group("g")])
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

describe("comparisons", () => {
  test("open after every tab, in front, side by side and formatted", () => {
    const opened = openComparison(workspaceOf("a", "b", "c"), "x", "a", "c")
    expect(ids(opened)).toEqual(["a", "b", "c", "x"])
    expect(opened.activeId).toBe("x")
    expect(tabById(opened, "x")).toEqual(comparison("x", "a", "c"))
  })

  test("bring the comparison of the same two files to the front, either way round, instead of opening another", () => {
    const opened = activateTab(openComparison(workspaceOf("a", "b"), "x", "a", "b"), "a")
    expect(openComparison(opened, "y", "a", "b")).toEqual({ ...opened, activeId: "x" })
    expect(openComparison(opened, "y", "b", "a")).toEqual({ ...opened, activeId: "x" })
  })

  test("do not open for a missing tab, a file with itself, or a comparison", () => {
    const workspace = workspaceOf("a", "b", comparison("x", "a", "b"))
    expect(openComparison(workspace, "y", "a", "missing")).toBe(workspace)
    expect(openComparison(workspace, "y", "a", "a")).toBe(workspace)
    expect(openComparison(workspace, "y", "x", "a")).toBe(workspace)
    expect(openComparison(workspace, "y", "a", "x")).toBe(workspace)
  })

  test("close with either of their files, and the tab in front moves on", () => {
    const workspace = activateTab(workspaceOf("a", "b", "c", comparison("x", "a", "b"), "d"), "x")
    const closed = closeTab(workspace, "b")
    expect(ids(closed)).toEqual(["a", "c", "d"])
    expect(closed.activeId).toBe("d")
    expect(ids(closeTab(workspace, "c"))).toEqual(["a", "b", "x", "d"])
  })

  test("leave their files open when they close", () => {
    expect(ids(closeTab(workspaceOf("a", "b", comparison("x", "a", "b")), "x"))).toEqual(["a", "b"])
  })

  test("close with a group that holds one of their files", () => {
    const grouped = { ...layout(["a@g", "b"]), tabs: [...layout(["a@g", "b"]).tabs, comparison("x", "a", "b")] }
    expect(ids(closeGroup(grouped, "g"))).toEqual(["b"])
  })

  test("keep their files open when the other tabs close", () => {
    const workspace = workspaceOf("a", "b", "c", comparison("x", "a", "c"), "d")
    expect(ids(closeOtherTabs(workspace, "x"))).toEqual(["a", "c", "x"])
    expect(ids(closeOtherTabs(workspace, "a"))).toEqual(["a"])
  })

  test("keep their files open when the tabs to their right close", () => {
    const workspace = workspaceOf(comparison("x", "b", "c"), "a", "b", "c", "d")
    expect(ids(closeTabsToTheRight(workspace, "x"))).toEqual(["x", "b", "c"])
  })

  test("change their layout and text, and swap their files with the names", () => {
    const workspace = workspaceOf("a", "b", comparison("x", "a", "b"))
    const inline = changeComparison(workspace, "x", { layout: "inline", text: "source" })
    expect(tabById(inline, "x")?.location).toEqual({
      kind: "compare",
      leftId: "a",
      rightId: "b",
      layout: "inline",
      text: "source",
    })
    const swapped = tabById(changeComparison(workspace, "x", { swap: true }), "x")
    expect(swapped?.name).toBe("b.xml ↔ a.xml")
    expect(swapped?.location).toMatchObject({ leftId: "b", rightId: "a" })
  })

  test("stay as they are when nothing changes or the tab shows a file", () => {
    const workspace = workspaceOf("a", "b", comparison("x", "a", "b"))
    expect(changeComparison(workspace, "x", { layout: "split", text: "formatted", swap: false })).toBe(workspace)
    expect(changeComparison(workspace, "a", { layout: "inline" })).toBe(workspace)
    expect(changeComparison(workspace, "missing", { swap: true })).toBe(workspace)
  })

  test("close when repaired if a file is missing, compares itself or is a comparison", () => {
    const workspace = activateTab(
      workspaceOf(
        "a",
        "b",
        comparison("x", "a", "b"),
        comparison("gone", "a", "missing"),
        comparison("self", "a", "a"),
        comparison("nested", "x", "a"),
      ),
      "gone",
    )
    const repaired = repairWorkspace(workspace)
    expect(ids(repaired)).toEqual(["a", "b", "x"])
    expect(repaired.activeId).toBe("x")
    const valid = workspaceOf("a", "b", comparison("x", "a", "b"))
    expect(repairWorkspace(valid)).toBe(valid)
  })

  test("are named after the names their files show", () => {
    const workspace = workspaceOf(
      tab("a", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/in/invoice.xml" } }),
      tab("b", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/out/invoice.xml" } }),
      tab("c", { label: "Order" }),
      comparison("x", "a", "b"),
      comparison("y", "c", "a"),
      { ...comparison("z", "b", "c"), label: "Mine" },
    )
    expect(Object.fromEntries(tabLabels(workspace.tabs))).toEqual({
      a: "invoice.xml · in",
      b: "invoice.xml · out",
      c: "Order",
      x: "invoice.xml · in ↔ invoice.xml · out",
      y: "Order ↔ invoice.xml · in",
      z: "Mine",
    })
  })

  test("with the same name are numbered", () => {
    const tabs = [tab("a"), tab("b"), comparison("x", "a", "b"), comparison("y", "a", "b")]
    expect(tabLabels(tabs).get("y")).toBe("a.xml ↔ b.xml (2)")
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

  /**
   * Checks the rules of a workspace about groups: a group's tabs are next to each other and
   * pinned as it is, every group has a tab and every tab's group exists, and the tab in front
   * is not hidden.
   *
   * @param workspace - The workspace.
   */
  function expectGroupRules(workspace: Workspace): void {
    const groupIds = workspace.groups.map(({ id }) => id)
    expect(new Set(groupIds).size).toBe(groupIds.length)
    for (const each of workspace.groups) {
      const indexes = workspace.tabs.flatMap((member, index) => (member.groupId === each.id ? [index] : []))
      expect(indexes.length).toBeGreaterThan(0)
      expect((indexes.at(-1) ?? 0) - (indexes[0] ?? 0)).toBe(indexes.length - 1)
      expect(tabsOfGroup(workspace, each.id).every((member) => member.pinned === each.pinned)).toBe(true)
    }
    for (const each of workspace.tabs) if (each.groupId) expect(groupIds).toContain(each.groupId)
    for (const each of workspace.tabs) {
      if (each.location.kind !== "compare") continue
      const { leftId, rightId } = each.location
      expect(leftId).not.toBe(rightId)
      expect(tabById(workspace, leftId)?.location.kind).not.toBe("compare")
      expect(tabById(workspace, rightId)?.location.kind).not.toBe("compare")
    }
    const active = workspace.tabs.find((each) => each.id === workspace.activeId)
    if (active) expect(isHidden(workspace, active)).toBe(false)
  }

  test("pinned tabs come first, ids stay unique, groups hold together, comparisons compare files and a tab is in front whenever there are tabs", () => {
    const random = randomFrom(7)
    const pick = (workspace: Workspace): string =>
      workspace.tabs[Math.floor(random() * (workspace.tabs.length + 1))]?.id ?? "missing"
    const pickGroup = (workspace: Workspace): string =>
      workspace.groups[Math.floor(random() * (workspace.groups.length + 1))]?.id ?? "missing"
    const yes = (): boolean => random() < 0.5
    let workspace = EMPTY_WORKSPACE
    let next = 0
    for (let step = 0; step < 4000; step++) {
      const choice = Math.floor(random() * 19)
      if (choice === 0) workspace = openTab(workspace, tab(String(next++), { pinned: random() < 0.3 }), yes())
      else if (choice === 1) workspace = closeTab(workspace, pick(workspace))
      else if (choice === 2) workspace = closeOtherTabs(workspace, pick(workspace))
      else if (choice === 3) workspace = closeTabsToTheRight(workspace, pick(workspace))
      else if (choice === 4) workspace = setPinned(workspace, pick(workspace), yes())
      else if (choice === 5) workspace = moveTab(workspace, pick(workspace), Math.floor(random() * 12) - 2)
      else if (choice === 6) workspace = activateTab(workspace, pick(workspace))
      else if (choice === 7) workspace = createGroup(workspace, pick(workspace), `g${String(next++)}`, "Group")
      else if (choice === 8) workspace = addToGroup(workspace, pick(workspace), pickGroup(workspace))
      else if (choice === 9) workspace = removeFromGroup(workspace, pick(workspace))
      else if (choice === 10) workspace = ungroup(workspace, pickGroup(workspace))
      else if (choice === 11) workspace = closeGroup(workspace, pickGroup(workspace))
      else if (choice === 12) workspace = setGroupCollapsed(workspace, pickGroup(workspace), yes())
      else if (choice === 13) workspace = setGroupPinned(workspace, pickGroup(workspace), yes())
      else if (choice === 14) workspace = moveGroup(workspace, pickGroup(workspace), Math.floor(random() * 12) - 2)
      else if (choice === 15) workspace = setGroupCollapsed(workspace, pickGroup(workspace), true)
      else if (choice === 16)
        workspace = openComparison(workspace, `c${String(next++)}`, pick(workspace), pick(workspace))
      else if (choice === 17)
        workspace = changeComparison(workspace, pick(workspace), { swap: yes(), layout: "inline" })
      else workspace = openTab(workspace, tab(String(next++)))
      const pinned = workspace.tabs.map((each) => each.pinned)
      expect(pinned).toEqual(pinned.toSorted((a, b) => Number(b) - Number(a)))
      expect(new Set(ids(workspace)).size).toBe(workspace.tabs.length)
      if (workspace.tabs.length === 0) expect(workspace.activeId).toBeNull()
      else expect(ids(workspace)).toContain(workspace.activeId ?? "none")
      expectGroupRules(workspace)
      expect(repairWorkspace(workspace)).toBe(workspace)
    }
  })
})
