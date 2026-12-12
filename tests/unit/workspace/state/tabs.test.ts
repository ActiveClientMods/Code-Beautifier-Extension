import { describe, expect, test } from "bun:test";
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
} from "../../../../src/workspace/state/tabs.ts";
import { EMPTY_WORKSPACE } from "../../../../src/workspace/state/workspace.ts";
import { ids, layout, placed, tab, workspaceOf } from "../../support/workspace.ts";

describe("openTab", () => {
  test("adds a tab at the end and brings it to the front", () => {
    const opened = openTab(workspaceOf("a", "b"), tab("c"));
    expect(ids(opened)).toEqual(["a", "b", "c"]);
    expect(opened.activeId).toBe("c");
  });

  test("can leave the tab in front where it is, except when there was none", () => {
    expect(openTab(workspaceOf("a"), tab("b"), false).activeId).toBe("a");
    expect(openTab(EMPTY_WORKSPACE, tab("a"), false).activeId).toBe("a");
  });

  test("puts a pinned tab after the other pinned tabs", () => {
    const opened = openTab(workspaceOf(tab("p", { pinned: true }), "a"), tab("q", { pinned: true }));
    expect(ids(opened)).toEqual(["p", "q", "a"]);
  });

  test("adds a tab in no group", () => {
    const opened = openTab(layout(["a@g"]), tab("b", { groupId: "g" }));
    expect(placed(opened)).toEqual(["a@g", "b"]);
  });

  test("does not add a tab with the same id again, but brings it to the front", () => {
    const workspace = workspaceOf("a", "b");
    expect(ids(openTab(workspace, tab("b")))).toEqual(["a", "b"]);
    expect(openTab(workspace, tab("b")).activeId).toBe("b");
    expect(openTab(workspace, tab("b"), false)).toBe(workspace);
  });
});

describe("activateTab", () => {
  test("brings a tab to the front", () => {
    expect(activateTab(workspaceOf("a", "b"), "b").activeId).toBe("b");
  });

  test("changes nothing for a tab that is already in front or does not exist", () => {
    const workspace = workspaceOf("a", "b");
    expect(activateTab(workspace, "a")).toBe(workspace);
    expect(activateTab(workspace, "x")).toBe(workspace);
  });
});

describe("closeTab", () => {
  test("brings the tab to the right to the front, or else the one to the left", () => {
    const workspace = activateTab(workspaceOf("a", "b", "c"), "b");
    expect(closeTab(workspace, "b").activeId).toBe("c");
    const last = activateTab(workspace, "c");
    expect(closeTab(last, "c").activeId).toBe("b");
  });

  test("keeps the tab in front when another one closes", () => {
    const closed = closeTab(workspaceOf("a", "b", "c"), "c");
    expect(ids(closed)).toEqual(["a", "b"]);
    expect(closed.activeId).toBe("a");
  });

  test("leaves no tab in front when the last one closes", () => {
    expect(closeTab(workspaceOf("a"), "a")).toEqual(EMPTY_WORKSPACE);
  });

  test("changes nothing for a tab that does not exist", () => {
    const workspace = workspaceOf("a");
    expect(closeTab(workspace, "x")).toBe(workspace);
    expect(closeTab(EMPTY_WORKSPACE, "x")).toBe(EMPTY_WORKSPACE);
  });
});

describe("closeOtherTabs", () => {
  test("keeps the pinned tabs and the one, and brings it to the front", () => {
    const closed = closeOtherTabs(workspaceOf(tab("p", { pinned: true }), "a", "b", "c"), "b");
    expect(ids(closed)).toEqual(["p", "b"]);
    expect(closed.activeId).toBe("b");
  });

  test("changes nothing for a tab that does not exist", () => {
    const workspace = workspaceOf("a", "b");
    expect(closeOtherTabs(workspace, "x")).toBe(workspace);
  });
});

describe("closeTabsToTheRight", () => {
  test("closes the tabs to the right that are not pinned", () => {
    const workspace = workspaceOf(tab("p", { pinned: true }), tab("q", { pinned: true }), "a", "b");
    expect(ids(closeTabsToTheRight(workspace, "p"))).toEqual(["p", "q"]);
    expect(ids(closeTabsToTheRight(workspace, "a"))).toEqual(["p", "q", "a"]);
  });

  test("brings the tab to the front when the one in front was closed", () => {
    const workspace = activateTab(workspaceOf("a", "b", "c"), "c");
    expect(closeTabsToTheRight(workspace, "a").activeId).toBe("a");
    expect(closeTabsToTheRight(activateTab(workspace, "b"), "b").activeId).toBe("b");
  });

  test("keeps the tab in front when it is not closed", () => {
    const workspace = workspaceOf("a", "b", "c");
    expect(closeTabsToTheRight(workspace, "b").activeId).toBe("a");
  });

  test("changes nothing for the last tab or a tab that does not exist", () => {
    const workspace = workspaceOf("a", "b");
    expect(closeTabsToTheRight(workspace, "b")).toBe(workspace);
    expect(closeTabsToTheRight(workspace, "x")).toBe(workspace);
  });
});

describe("setPinned", () => {
  test("moves a pinned tab to the end of the pinned tabs", () => {
    const pinned = setPinned(workspaceOf(tab("p", { pinned: true }), "a", "b"), "b", true);
    expect(ids(pinned)).toEqual(["p", "b", "a"]);
    expect(pinned.tabs[1]?.pinned).toBe(true);
  });

  test("moves an unpinned tab to the start of the others", () => {
    const workspace = workspaceOf(tab("p", { pinned: true }), tab("q", { pinned: true }), "a");
    const unpinned = setPinned(workspace, "p", false);
    expect(ids(unpinned)).toEqual(["q", "p", "a"]);
    expect(unpinned.tabs.map(({ pinned }) => pinned)).toEqual([true, false, false]);
  });

  test("keeps the tab in front", () => {
    const workspace = activateTab(workspaceOf("a", "b"), "b");
    expect(setPinned(workspace, "b", true).activeId).toBe("b");
  });

  test("changes nothing when the tab already is as asked or does not exist", () => {
    const workspace = workspaceOf(tab("p", { pinned: true }), "a");
    expect(setPinned(workspace, "p", true)).toBe(workspace);
    expect(setPinned(workspace, "a", false)).toBe(workspace);
    expect(setPinned(workspace, "x", true)).toBe(workspace);
  });
});

describe("moveTab", () => {
  const workspace = workspaceOf(tab("p", { pinned: true }), tab("q", { pinned: true }), "a", "b", "c");

  test("moves a tab within its section", () => {
    expect(ids(moveTab(workspace, "c", 2))).toEqual(["p", "q", "c", "a", "b"]);
    expect(ids(moveTab(workspace, "a", 4))).toEqual(["p", "q", "b", "c", "a"]);
    expect(ids(moveTab(workspace, "q", 0))).toEqual(["q", "p", "a", "b", "c"]);
  });

  test("keeps a tab in its own section", () => {
    expect(ids(moveTab(workspace, "a", 0))).toEqual(ids(workspace));
    expect(ids(moveTab(workspace, "b", 0))).toEqual(["p", "q", "b", "a", "c"]);
    expect(ids(moveTab(workspace, "p", 4))).toEqual(["q", "p", "a", "b", "c"]);
    expect(ids(moveTab(workspace, "a", 99))).toEqual(["p", "q", "b", "c", "a"]);
    expect(ids(moveTab(workspace, "a", -5))).toEqual(ids(workspace));
  });

  test("drops the fraction of a place", () => {
    expect(ids(moveTab(workspace, "c", 2.9))).toEqual(["p", "q", "c", "a", "b"]);
  });

  test("changes nothing for a place that is no number, the same place or a tab that does not exist", () => {
    expect(moveTab(workspace, "a", Number.NaN)).toBe(workspace);
    expect(moveTab(workspace, "a", 2)).toBe(workspace);
    expect(moveTab(workspace, "x", 0)).toBe(workspace);
  });
});

describe("renameTab", () => {
  test("gives a tab a name of its own without spaces around it", () => {
    expect(renameTab(workspaceOf("a"), "a", "  Order 1 ").tabs[0]?.label).toBe("Order 1");
  });

  test("goes back to the file's name for an empty name or the file's own name", () => {
    const renamed = renameTab(workspaceOf("a"), "a", "Order 1");
    expect(renameTab(renamed, "a", "   ").tabs[0]?.label).toBeUndefined();
    expect(renameTab(renamed, "a", "a.xml").tabs[0]?.label).toBeUndefined();
  });

  test("changes nothing when the name stays or the tab does not exist", () => {
    const workspace = workspaceOf("a");
    expect(renameTab(workspace, "a", "a.xml")).toBe(workspace);
    expect(renameTab(workspace, "a", "")).toBe(workspace);
    expect(renameTab(workspace, "x", "Order")).toBe(workspace);
  });
});

describe("replaceFile", () => {
  test("points a tab at another file and keeps its place, pin and name", () => {
    const workspace = workspaceOf(tab("p", { pinned: true, label: "Order" }), "a");
    const replaced = replaceFile(workspace, "p", "new.xml", { kind: "handle", key: "k" });
    expect(replaced.tabs[0]).toEqual({
      id: "p",
      name: "new.xml",
      label: "Order",
      location: { kind: "handle", key: "k" },
      pinned: true,
    });
    expect(replaced.tabs[1]).toBe(workspace.tabs[1]);
    expect(replaced.activeId).toBe(workspace.activeId);
  });

  test("changes nothing for a tab that does not exist", () => {
    const workspace = workspaceOf("a");
    expect(replaceFile(workspace, "x", "new.xml", { kind: "session" })).toBe(workspace);
  });
});
