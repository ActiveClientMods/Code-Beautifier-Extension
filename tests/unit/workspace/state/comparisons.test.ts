import { describe, expect, test } from "bun:test";
import { changeComparison, openComparison } from "../../../../src/workspace/state/comparisons.ts";
import { closeGroup } from "../../../../src/workspace/state/groups.ts";
import { tabLabels } from "../../../../src/workspace/state/labels.ts";
import { repairWorkspace } from "../../../../src/workspace/state/rules.ts";
import { activateTab, closeOtherTabs, closeTab, closeTabsToTheRight } from "../../../../src/workspace/state/tabs.ts";
import { tabById } from "../../../../src/workspace/state/workspace.ts";
import { comparison, ids, layout, tab, workspaceOf } from "../../support/workspace.ts";

describe("comparisons", () => {
  test("open after every tab, in front, side by side and formatted", () => {
    const opened = openComparison(workspaceOf("a", "b", "c"), "x", "a", "c");
    expect(ids(opened)).toEqual(["a", "b", "c", "x"]);
    expect(opened.activeId).toBe("x");
    expect(tabById(opened, "x")).toEqual(comparison("x", "a", "c"));
  });

  test("bring the comparison of the same two files to the front, either way round, instead of opening another", () => {
    const opened = activateTab(openComparison(workspaceOf("a", "b"), "x", "a", "b"), "a");
    expect(openComparison(opened, "y", "a", "b")).toEqual({ ...opened, activeId: "x" });
    expect(openComparison(opened, "y", "b", "a")).toEqual({ ...opened, activeId: "x" });
  });

  test("do not open for a missing tab, a file with itself, or a comparison", () => {
    const workspace = workspaceOf("a", "b", comparison("x", "a", "b"));
    expect(openComparison(workspace, "y", "a", "missing")).toBe(workspace);
    expect(openComparison(workspace, "y", "a", "a")).toBe(workspace);
    expect(openComparison(workspace, "y", "x", "a")).toBe(workspace);
    expect(openComparison(workspace, "y", "a", "x")).toBe(workspace);
  });

  test("close with either of their files, and the tab in front moves on", () => {
    const workspace = activateTab(workspaceOf("a", "b", "c", comparison("x", "a", "b"), "d"), "x");
    const closed = closeTab(workspace, "b");
    expect(ids(closed)).toEqual(["a", "c", "d"]);
    expect(closed.activeId).toBe("d");
    expect(ids(closeTab(workspace, "c"))).toEqual(["a", "b", "x", "d"]);
  });

  test("leave their files open when they close", () => {
    expect(ids(closeTab(workspaceOf("a", "b", comparison("x", "a", "b")), "x"))).toEqual(["a", "b"]);
  });

  test("close with a group that holds one of their files", () => {
    const grouped = { ...layout(["a@g", "b"]), tabs: [...layout(["a@g", "b"]).tabs, comparison("x", "a", "b")] };
    expect(ids(closeGroup(grouped, "g"))).toEqual(["b"]);
  });

  test("keep their files open when the other tabs close", () => {
    const workspace = workspaceOf("a", "b", "c", comparison("x", "a", "c"), "d");
    expect(ids(closeOtherTabs(workspace, "x"))).toEqual(["a", "c", "x"]);
    expect(ids(closeOtherTabs(workspace, "a"))).toEqual(["a"]);
  });

  test("keep their files open when the tabs to their right close", () => {
    const workspace = workspaceOf(comparison("x", "b", "c"), "a", "b", "c", "d");
    expect(ids(closeTabsToTheRight(workspace, "x"))).toEqual(["x", "b", "c"]);
  });

  test("change their layout and text, and swap their files with the names", () => {
    const workspace = workspaceOf("a", "b", comparison("x", "a", "b"));
    const inline = changeComparison(workspace, "x", { layout: "inline", text: "source" });
    expect(tabById(inline, "x")?.location).toEqual({
      kind: "compare",
      leftId: "a",
      rightId: "b",
      layout: "inline",
      text: "source",
    });
    const swapped = tabById(changeComparison(workspace, "x", { swap: true }), "x");
    expect(swapped?.name).toBe("b.xml ↔ a.xml");
    expect(swapped?.location).toMatchObject({ leftId: "b", rightId: "a" });
  });

  test("stay as they are when nothing changes or the tab shows a file", () => {
    const workspace = workspaceOf("a", "b", comparison("x", "a", "b"));
    expect(changeComparison(workspace, "x", { layout: "split", text: "formatted", swap: false })).toBe(workspace);
    expect(changeComparison(workspace, "a", { layout: "inline" })).toBe(workspace);
    expect(changeComparison(workspace, "missing", { swap: true })).toBe(workspace);
  });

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
    );
    const repaired = repairWorkspace(workspace);
    expect(ids(repaired)).toEqual(["a", "b", "x"]);
    expect(repaired.activeId).toBe("x");
    const valid = workspaceOf("a", "b", comparison("x", "a", "b"));
    expect(repairWorkspace(valid)).toBe(valid);
  });

  test("are named after the names their files show", () => {
    const workspace = workspaceOf(
      tab("a", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/in/invoice.xml" } }),
      tab("b", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/out/invoice.xml" } }),
      tab("c", { label: "Order" }),
      comparison("x", "a", "b"),
      comparison("y", "c", "a"),
      { ...comparison("z", "b", "c"), label: "Mine" },
    );
    expect(Object.fromEntries(tabLabels(workspace.tabs))).toEqual({
      a: "invoice.xml · in",
      b: "invoice.xml · out",
      c: "Order",
      x: "invoice.xml · in ↔ invoice.xml · out",
      y: "Order ↔ invoice.xml · in",
      z: "Mine",
    });
  });

  test("with the same name are numbered", () => {
    const tabs = [tab("a"), tab("b"), comparison("x", "a", "b"), comparison("y", "a", "b")];
    expect(tabLabels(tabs).get("y")).toBe("a.xml ↔ b.xml (2)");
  });
});
