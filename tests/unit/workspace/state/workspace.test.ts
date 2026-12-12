import { describe, expect, test } from "bun:test";
import { groupById, isHidden, tabsAt, tabsOfGroup } from "../../../../src/workspace/state/workspace.ts";
import { group, ids, layout, tab, workspaceOf } from "../../support/workspace.ts";

describe("tabsAt", () => {
  test("finds the tabs of a file by its address", () => {
    const workspace = workspaceOf("a", tab("b", { location: { kind: "url", url: "file:///C:/data/a.xml" } }), "c");
    expect(tabsAt(workspace, "file:///C:/data/a.xml").map(({ id }) => id)).toEqual(["a", "b"]);
    expect(tabsAt(workspace, "file:///C:/data/x.xml")).toEqual([]);
  });
});

describe("finding groups", () => {
  test("finds a group, its tabs and whether they are hidden", () => {
    const workspace = layout(["a@g", "b@g", "c@h", "d"], [group("h", { collapsed: true })]);
    expect(groupById(workspace, "g")?.name).toBe("g");
    expect(groupById(workspace, "x")).toBeUndefined();
    expect(ids({ ...workspace, tabs: tabsOfGroup(workspace, "g") })).toEqual(["a", "b"]);
    expect(tabsOfGroup(workspace, "x")).toEqual([]);
    expect(workspace.tabs.map((each) => isHidden(workspace, each))).toEqual([false, false, true, false]);
  });
});
