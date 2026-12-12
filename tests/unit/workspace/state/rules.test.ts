import { describe, expect, test } from "bun:test";
import { changeComparison, openComparison } from "../../../../src/workspace/state/comparisons.ts";
import {
  addToGroup,
  closeGroup,
  createGroup,
  moveGroup,
  removeFromGroup,
  setGroupCollapsed,
  setGroupPinned,
  ungroup,
} from "../../../../src/workspace/state/groups.ts";
import { repairWorkspace } from "../../../../src/workspace/state/rules.ts";
import {
  activateTab,
  closeOtherTabs,
  closeTab,
  closeTabsToTheRight,
  moveTab,
  openTab,
  setPinned,
} from "../../../../src/workspace/state/tabs.ts";
import {
  EMPTY_WORKSPACE,
  isHidden,
  tabById,
  tabsOfGroup,
  type Workspace,
} from "../../../../src/workspace/state/workspace.ts";
import { group, ids, layout, placed, tab } from "../../support/workspace.ts";

describe("repairWorkspace", () => {
  test("returns a workspace that keeps the rules as it is", () => {
    const workspace = layout(["p*", "a*@g", "b@h", "c@h", "d"]);
    expect(repairWorkspace(workspace)).toBe(workspace);
  });

  test("takes tabs out of groups that do not exist", () => {
    const workspace = layout(["a@g", "b"]);
    expect(placed(repairWorkspace({ ...workspace, groups: [] }))).toEqual(["a", "b"]);
  });

  test("gives tabs the pin of their group and puts pinned tabs first", () => {
    const workspace = layout(["a", "b@g", "c@g"], [group("g", { pinned: true })]);
    expect(placed(repairWorkspace(workspace))).toEqual(["b*@g", "c*@g", "a"]);
  });

  test("gathers a group's tabs where its first tab is", () => {
    expect(placed(repairWorkspace(layout(["a@g", "b", "c@g", "d@h", "e", "f@h"])))).toEqual([
      "a@g",
      "c@g",
      "b",
      "d@h",
      "f@h",
      "e",
    ]);
  });

  test("drops groups without tabs and opens the group of the tab in front", () => {
    const workspace = layout(["a@g"], [group("g", { collapsed: true })]);
    const repaired = repairWorkspace({ ...workspace, groups: [...workspace.groups, group("empty")] });
    expect(repaired.groups).toEqual([group("g")]);
  });
});

describe("the rules every workspace keeps", () => {
  /**
   * Returns pseudo-random numbers from a fixed seed, so a failure can be repeated.
   *
   * @param seed - The seed.
   * @returns A function that returns the next number, from 0 up to 1.
   */
  function randomFrom(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
      return state / 2 ** 31;
    };
  }

  /**
   * Checks the rules of a workspace about groups: a group's tabs are next to each other and
   * pinned as it is, every group has a tab and every tab's group exists, and the tab in front
   * is not hidden.
   *
   * @param workspace - The workspace.
   */
  function expectGroupRules(workspace: Workspace): void {
    const groupIds = workspace.groups.map(({ id }) => id);
    expect(new Set(groupIds).size).toBe(groupIds.length);
    for (const each of workspace.groups) {
      const indexes = workspace.tabs.flatMap((member, index) => (member.groupId === each.id ? [index] : []));
      expect(indexes.length).toBeGreaterThan(0);
      expect((indexes.at(-1) ?? 0) - (indexes[0] ?? 0)).toBe(indexes.length - 1);
      expect(tabsOfGroup(workspace, each.id).every((member) => member.pinned === each.pinned)).toBe(true);
    }
    for (const each of workspace.tabs) if (each.groupId) expect(groupIds).toContain(each.groupId);
    for (const each of workspace.tabs) {
      if (each.location.kind !== "compare") continue;
      const { leftId, rightId } = each.location;
      expect(leftId).not.toBe(rightId);
      expect(tabById(workspace, leftId)?.location.kind).not.toBe("compare");
      expect(tabById(workspace, rightId)?.location.kind).not.toBe("compare");
    }
    const active = workspace.tabs.find((each) => each.id === workspace.activeId);
    if (active) expect(isHidden(workspace, active)).toBe(false);
  }

  test("pinned tabs come first, ids stay unique, groups hold together, comparisons compare files and a tab is in front whenever there are tabs", () => {
    const random = randomFrom(7);
    const pick = (workspace: Workspace): string =>
      workspace.tabs[Math.floor(random() * (workspace.tabs.length + 1))]?.id ?? "missing";
    const pickGroup = (workspace: Workspace): string =>
      workspace.groups[Math.floor(random() * (workspace.groups.length + 1))]?.id ?? "missing";
    const yes = (): boolean => random() < 0.5;
    let workspace = EMPTY_WORKSPACE;
    let next = 0;
    for (let step = 0; step < 4000; step++) {
      const choice = Math.floor(random() * 19);
      if (choice === 0) workspace = openTab(workspace, tab(String(next++), { pinned: random() < 0.3 }), yes());
      else if (choice === 1) workspace = closeTab(workspace, pick(workspace));
      else if (choice === 2) workspace = closeOtherTabs(workspace, pick(workspace));
      else if (choice === 3) workspace = closeTabsToTheRight(workspace, pick(workspace));
      else if (choice === 4) workspace = setPinned(workspace, pick(workspace), yes());
      else if (choice === 5) workspace = moveTab(workspace, pick(workspace), Math.floor(random() * 12) - 2);
      else if (choice === 6) workspace = activateTab(workspace, pick(workspace));
      else if (choice === 7) workspace = createGroup(workspace, pick(workspace), `g${String(next++)}`, "Group");
      else if (choice === 8) workspace = addToGroup(workspace, pick(workspace), pickGroup(workspace));
      else if (choice === 9) workspace = removeFromGroup(workspace, pick(workspace));
      else if (choice === 10) workspace = ungroup(workspace, pickGroup(workspace));
      else if (choice === 11) workspace = closeGroup(workspace, pickGroup(workspace));
      else if (choice === 12) workspace = setGroupCollapsed(workspace, pickGroup(workspace), yes());
      else if (choice === 13) workspace = setGroupPinned(workspace, pickGroup(workspace), yes());
      else if (choice === 14) workspace = moveGroup(workspace, pickGroup(workspace), Math.floor(random() * 12) - 2);
      else if (choice === 15) workspace = setGroupCollapsed(workspace, pickGroup(workspace), true);
      else if (choice === 16)
        workspace = openComparison(workspace, `c${String(next++)}`, pick(workspace), pick(workspace));
      else if (choice === 17)
        workspace = changeComparison(workspace, pick(workspace), { swap: yes(), layout: "inline" });
      else workspace = openTab(workspace, tab(String(next++)));
      const pinned = workspace.tabs.map((each) => each.pinned);
      expect(pinned).toEqual(pinned.toSorted((a, b) => Number(b) - Number(a)));
      expect(new Set(ids(workspace)).size).toBe(workspace.tabs.length);
      if (workspace.tabs.length === 0) expect(workspace.activeId).toBeNull();
      else expect(ids(workspace)).toContain(workspace.activeId ?? "none");
      expectGroupRules(workspace);
      expect(repairWorkspace(workspace)).toBe(workspace);
    }
  });
});
