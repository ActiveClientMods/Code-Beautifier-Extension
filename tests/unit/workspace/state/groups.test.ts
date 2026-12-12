import { describe, expect, test } from "bun:test";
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
} from "../../../../src/workspace/state/groups.ts";
import { activateTab, closeTab, moveTab, setPinned } from "../../../../src/workspace/state/tabs.ts";
import { EMPTY_WORKSPACE, GROUP_COLORS, groupById, isHidden } from "../../../../src/workspace/state/workspace.ts";
import { group, layout, placed } from "../../support/workspace.ts";

describe("createGroup", () => {
  test("puts a tab in a new group with the name trimmed and the first colour", () => {
    const grouped = createGroup(layout(["a", "b", "c"]), "b", "g", "  Orders ");
    expect(placed(grouped)).toEqual(["a", "b@g", "c"]);
    expect(grouped.groups).toEqual([{ id: "g", name: "Orders", color: "blue", pinned: false, collapsed: false }]);
  });

  test("takes the first colour no other group has, and starts over when all are taken", () => {
    const red = layout(["a@r", "b"], [group("r", { color: "blue" })]);
    expect(groupById(createGroup(red, "b", "g", "G"), "g")?.color).toBe("red");
    const full = layout(
      GROUP_COLORS.map((color) => `${color}@${color}`).concat("x"),
      GROUP_COLORS.map((color) => group(color, { color })),
    );
    expect(groupById(createGroup(full, "x", "g", "G"), "g")?.color).toBe("blue");
  });

  test("makes a pinned group of a pinned tab", () => {
    const grouped = createGroup(layout(["p*", "a"]), "p", "g", "G");
    expect(placed(grouped)).toEqual(["p*@g", "a"]);
    expect(groupById(grouped, "g")?.pinned).toBe(true);
  });

  test("takes a tab out of its group first, and puts it after that group", () => {
    const grouped = createGroup(layout(["a@h", "b@h", "c@h", "d"]), "b", "g", "G");
    expect(placed(grouped)).toEqual(["a@h", "c@h", "b@g", "d"]);
  });

  test("drops the group the tab leaves when it was its last tab", () => {
    const grouped = createGroup(layout(["a@h", "b"]), "a", "g", "G");
    expect(grouped.groups.map(({ id, color }) => `${id} ${color}`)).toEqual(["g blue"]);
  });

  test("changes nothing for a tab that does not exist or a group id in use", () => {
    const workspace = layout(["a@g", "b"]);
    expect(createGroup(workspace, "x", "h", "H")).toBe(workspace);
    expect(createGroup(workspace, "b", "g", "G")).toBe(workspace);
  });
});

describe("addToGroup", () => {
  test("adds a tab after the group's other tabs", () => {
    expect(placed(addToGroup(layout(["a@g", "b@g", "c", "d"]), "d", "g"))).toEqual(["a@g", "b@g", "d@g", "c"]);
    expect(placed(addToGroup(layout(["a", "b@g"]), "a", "g"))).toEqual(["b@g", "a@g"]);
  });

  test("pins or unpins the tab as its group is", () => {
    expect(placed(addToGroup(layout(["p*", "a@g"]), "p", "g"))).toEqual(["a@g", "p@g"]);
    expect(placed(addToGroup(layout(["a*@g", "b"]), "b", "g"))).toEqual(["a*@g", "b*@g"]);
  });

  test("takes the tab out of its own group, which goes when it is empty", () => {
    const moved = addToGroup(layout(["a@h", "b@g"]), "a", "g");
    expect(placed(moved)).toEqual(["b@g", "a@g"]);
    expect(moved.groups.map(({ id }) => id)).toEqual(["g"]);
  });

  test("opens a collapsed group when the tab in front joins it", () => {
    const workspace = layout(["a", "b@g"], [group("g", { collapsed: true })]);
    expect(groupById(addToGroup(workspace, "a", "g"), "g")?.collapsed).toBe(false);
  });

  test("changes nothing for a tab or group that does not exist, or a tab already in the group", () => {
    const workspace = layout(["a@g", "b"]);
    expect(addToGroup(workspace, "x", "g")).toBe(workspace);
    expect(addToGroup(workspace, "b", "x")).toBe(workspace);
    expect(addToGroup(workspace, "a", "g")).toBe(workspace);
  });
});

describe("removeFromGroup", () => {
  test("puts a tab from the middle of a group after the group", () => {
    expect(placed(removeFromGroup(layout(["a@g", "b@g", "c@g", "d"]), "b"))).toEqual(["a@g", "c@g", "b", "d"]);
  });

  test("keeps the tab of a pinned group pinned, with the pinned tabs", () => {
    expect(placed(removeFromGroup(layout(["a*@g", "b*@g", "c"]), "a"))).toEqual(["b*@g", "a*", "c"]);
  });

  test("leaves the group's last tab where it is, and drops the group", () => {
    const removed = removeFromGroup(layout(["a", "b@g", "c"]), "b");
    expect(placed(removed)).toEqual(["a", "b", "c"]);
    expect(removed.groups).toEqual([]);
  });

  test("changes nothing for a tab in no group or one that does not exist", () => {
    const workspace = layout(["a@g", "b"]);
    expect(removeFromGroup(workspace, "b")).toBe(workspace);
    expect(removeFromGroup(workspace, "x")).toBe(workspace);
  });
});

describe("ungroup", () => {
  test("ends a group, and its tabs stay where they are and show again", () => {
    const workspace = layout(["a", "b@g", "c@g"], [group("g", { collapsed: true })]);
    const ended = ungroup(workspace, "g");
    expect(placed(ended)).toEqual(["a", "b", "c"]);
    expect(ended.groups).toEqual([]);
    expect(ended.tabs.some((each) => isHidden(ended, each))).toBe(false);
  });

  test("keeps the tabs of a pinned group pinned", () => {
    expect(placed(ungroup(layout(["a*@g", "b"]), "g"))).toEqual(["a*", "b"]);
  });

  test("changes nothing for a group that does not exist", () => {
    const workspace = layout(["a@g"]);
    expect(ungroup(workspace, "x")).toBe(workspace);
  });
});

describe("closeGroup", () => {
  test("closes a group with its tabs, pinned or not", () => {
    const closed = closeGroup(layout(["a*@g", "b*@g", "c"]), "g");
    expect(placed(closed)).toEqual(["c"]);
    expect(closed.groups).toEqual([]);
    expect(closed.activeId).toBe("c");
  });

  test("brings the tab to the right of the group to the front, or else the one to the left", () => {
    expect(closeGroup({ ...layout(["p*", "a@g", "b@g", "c"]), activeId: "b" }, "g").activeId).toBe("c");
    expect(closeGroup({ ...layout(["p*", "q*", "a@g", "b@g"]), activeId: "a" }, "g").activeId).toBe("q");
  });

  test("keeps the tab in front when it is not in the group", () => {
    expect(closeGroup(layout(["a", "b@g"]), "g").activeId).toBe("a");
  });

  test("brings a tab to the front that is not hidden in a collapsed group", () => {
    const workspace = layout(["a@g", "b@h", "c@h", "d"], [group("h", { collapsed: true })]);
    const closed = closeGroup(workspace, "g");
    expect(closed.activeId).toBe("d");
    expect(groupById(closed, "h")?.collapsed).toBe(true);
  });

  test("leaves no tab in front when every tab was in the group", () => {
    expect(closeGroup(layout(["a@g", "b@g"]), "g")).toEqual(EMPTY_WORKSPACE);
  });

  test("changes nothing for a group that does not exist", () => {
    const workspace = layout(["a@g"]);
    expect(closeGroup(workspace, "x")).toBe(workspace);
  });
});

describe("renameGroup and setGroupColor", () => {
  test("gives a group a name without spaces around it, and another colour", () => {
    expect(groupById(renameGroup(layout(["a@g"]), "g", "  Orders  "), "g")?.name).toBe("Orders");
    expect(groupById(setGroupColor(layout(["a@g"]), "g", "pink"), "g")?.color).toBe("pink");
  });

  test("keeps the old name for an empty one", () => {
    const workspace = layout(["a@g"]);
    expect(renameGroup(workspace, "g", "   ")).toBe(workspace);
  });

  test("changes nothing when the name or colour stays, or the group does not exist", () => {
    const workspace = layout(["a@g"]);
    expect(renameGroup(workspace, "g", "g")).toBe(workspace);
    expect(renameGroup(workspace, "x", "X")).toBe(workspace);
    expect(setGroupColor(workspace, "g", "blue")).toBe(workspace);
    expect(setGroupColor(workspace, "x", "red")).toBe(workspace);
  });
});

describe("setGroupCollapsed", () => {
  test("collapses a group and opens it again", () => {
    const collapsed = setGroupCollapsed(layout(["a", "b@g"]), "g", true);
    expect(groupById(collapsed, "g")?.collapsed).toBe(true);
    expect(collapsed.activeId).toBe("a");
    expect(groupById(setGroupCollapsed(collapsed, "g", false), "g")?.collapsed).toBe(false);
  });

  test("brings the nearest tab outside the group to the front when the tab in front is in it", () => {
    expect(setGroupCollapsed({ ...layout(["a", "b@g", "c@g", "d"]), activeId: "b" }, "g", true).activeId).toBe("d");
    expect(setGroupCollapsed({ ...layout(["a", "b@g", "c@g"]), activeId: "c" }, "g", true).activeId).toBe("a");
  });

  test("passes over tabs hidden in other collapsed groups", () => {
    const workspace = { ...layout(["a", "b@g", "c@h", "d"], [group("h", { collapsed: true })]), activeId: "b" };
    expect(setGroupCollapsed(workspace, "g", true).activeId).toBe("d");
  });

  test("can't collapse the group of the tab in front when every tab is in it", () => {
    const workspace = layout(["a@g", "b@g"]);
    expect(setGroupCollapsed(workspace, "g", true)).toBe(workspace);
  });

  test("opens the group again when one of its tabs comes to the front", () => {
    const workspace = layout(["a", "b@g"], [group("g", { collapsed: true })]);
    expect(groupById(activateTab(workspace, "b"), "g")?.collapsed).toBe(false);
  });

  test("changes nothing when the group already is as asked or does not exist", () => {
    const workspace = layout(["a", "b@g"]);
    expect(setGroupCollapsed(workspace, "g", false)).toBe(workspace);
    expect(setGroupCollapsed(workspace, "x", true)).toBe(workspace);
  });
});

describe("setGroupPinned", () => {
  test("pins a group's tabs and moves them to the end of the pinned tabs", () => {
    const pinned = setGroupPinned(layout(["p*", "a", "b@g", "c@g", "d"]), "g", true);
    expect(placed(pinned)).toEqual(["p*", "b*@g", "c*@g", "a", "d"]);
    expect(groupById(pinned, "g")?.pinned).toBe(true);
  });

  test("keeps the tab in front when the group holding it is pinned", () => {
    const workspace = { ...layout(["a", "b@g", "c@g"]), activeId: "c" };
    expect(setGroupPinned(workspace, "g", true).activeId).toBe("c");
  });

  test("unpins a group's tabs and moves them to the start of the others", () => {
    expect(placed(setGroupPinned(layout(["p*", "a*@g", "b*@g", "c"]), "g", false))).toEqual(["p*", "a@g", "b@g", "c"]);
  });

  test("changes nothing when the group already is as asked or does not exist", () => {
    const workspace = layout(["a@g"]);
    expect(setGroupPinned(workspace, "g", false)).toBe(workspace);
    expect(setGroupPinned(workspace, "x", true)).toBe(workspace);
  });
});

describe("moveGroup", () => {
  test("moves a group with its tabs, to the place of its first tab among the others", () => {
    const workspace = layout(["a", "b@g", "c@g", "d", "e"]);
    expect(placed(moveGroup(workspace, "g", 2))).toEqual(["a", "d", "b@g", "c@g", "e"]);
    expect(placed(moveGroup(workspace, "g", 9))).toEqual(["a", "d", "e", "b@g", "c@g"]);
    expect(placed(moveGroup(workspace, "g", 0))).toEqual(["b@g", "c@g", "a", "d", "e"]);
  });

  test("keeps a group in its own section", () => {
    expect(placed(moveGroup(layout(["p*", "a", "b@g"]), "g", 0))).toEqual(["p*", "b@g", "a"]);
    expect(placed(moveGroup(layout(["a*@g", "p*", "b"]), "g", 5))).toEqual(["p*", "a*@g", "b"]);
  });

  test("goes around another group, never into it", () => {
    expect(placed(moveGroup(layout(["a@h", "b@h", "c", "d@g"]), "g", 1))).toEqual(["d@g", "a@h", "b@h", "c"]);
    expect(placed(moveGroup(layout(["d@g", "a@h", "b@h", "c"]), "g", 1))).toEqual(["a@h", "b@h", "d@g", "c"]);
  });

  test("changes nothing for the same place, a place that is no number or a group that does not exist", () => {
    const workspace = layout(["a", "b@g", "c"]);
    expect(moveGroup(workspace, "g", 1)).toBe(workspace);
    expect(moveGroup(workspace, "g", Number.NaN)).toBe(workspace);
    expect(moveGroup(workspace, "x", 0)).toBe(workspace);
  });
});

describe("tabs in groups", () => {
  test("a tab in a group moves only within it", () => {
    const workspace = layout(["a@g", "b@g", "c@g", "d"]);
    expect(placed(moveTab(workspace, "a", 3))).toEqual(["b@g", "c@g", "a@g", "d"]);
    expect(placed(moveTab(workspace, "c", 0))).toEqual(["c@g", "a@g", "b@g", "d"]);
  });

  test("a tab in no group goes around groups", () => {
    const workspace = layout(["a", "b@g", "c@g", "d"]);
    expect(placed(moveTab(workspace, "a", 1))).toEqual(["b@g", "c@g", "a", "d"]);
    expect(placed(moveTab(workspace, "d", 2))).toEqual(["a", "d", "b@g", "c@g"]);
  });

  test("pinning a tab takes it out of its group", () => {
    const pinned = setPinned(layout(["a@g", "b@g", "c"]), "a", true);
    expect(placed(pinned)).toEqual(["a*", "b@g", "c"]);
    expect(placed(setPinned(layout(["a@g", "b"]), "a", true))).toEqual(["a*", "b"]);
    expect(setPinned(layout(["a@g", "b"]), "a", true).groups).toEqual([]);
  });

  test("closing a group's last tab drops the group", () => {
    expect(closeTab(layout(["a", "b@g"]), "b").groups).toEqual([]);
  });

  test("closing the tab in front passes over hidden tabs, or opens their group if none is left", () => {
    const hidden = [group("g", { collapsed: true })];
    expect(closeTab(layout(["a", "b@g", "c@g", "d"], hidden), "a").activeId).toBe("d");
    const opened = closeTab(layout(["a", "b@g", "c@g"], hidden), "a");
    expect(opened.activeId).toBe("b");
    expect(groupById(opened, "g")?.collapsed).toBe(false);
  });
});

describe("nextGroupNumber", () => {
  test("is one more than the number of groups", () => {
    expect(nextGroupNumber(EMPTY_WORKSPACE)).toBe(1);
    expect(nextGroupNumber(layout(["a@g", "b@h"], [group("g", { name: "Orders" })]))).toBe(3);
  });

  test("skips numbers that names already end in", () => {
    const workspace = layout(["a@g", "b@h"], [group("g", { name: "Group 1" }), group("h", { name: "Group 3" })]);
    expect(nextGroupNumber(workspace)).toBe(4);
  });
});
