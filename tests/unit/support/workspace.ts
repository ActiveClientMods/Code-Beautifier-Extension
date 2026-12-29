/**
 * Helpers the tests of the workspace share: tabs, groups and workspaces made from short names.
 *
 * @packageDocumentation
 */
import type { Tab, TabGroup, Workspace } from "../../../src/workspace/state/workspace.ts";

/**
 * Makes a tab of a file in `C:\data`.
 *
 * @param id - The tab's id, which is also the file's name without `.xml`.
 * @param changes - What differs from that.
 * @returns The tab.
 */
export const tab = (id: string, changes: Partial<Tab> = {}): Tab => ({
  id,
  name: `${id}.xml`,
  location: { kind: "url", url: `file:///C:/data/${id}.xml` },
  pinned: false,
  ...changes,
});

/**
 * Makes a tab of a JSON response.
 *
 * @param id - The tab's id.
 * @param url - The address it came from.
 * @param takenAt - When it was asked for, in milliseconds since 1970.
 * @returns The tab, named by the end of the address.
 */
export const responseTab = (id: string, url: string, takenAt = 0): Tab => ({
  id,
  name: url.split("/").at(-1) ?? "",
  location: { kind: "response", url, language: "JSON", takenAt, isRebuilt: false },
  pinned: false,
});

/**
 * Makes a workspace with tabs, the first one in front.
 *
 * @param tabs - The tabs, or the ids of unpinned tabs. Pinned tabs must come first.
 * @returns The workspace.
 */
export const workspaceOf = (...tabs: (Tab | string)[]): Workspace => {
  const all = tabs.map((each) => (typeof each === "string" ? tab(each) : each));
  return { tabs: all, groups: [], activeId: all[0]?.id ?? null };
};

/**
 * Returns the ids of the tabs in order.
 *
 * @param workspace - The workspace.
 * @returns The ids.
 */
export const ids = (workspace: Workspace): string[] => workspace.tabs.map(({ id }) => id);

/**
 * Makes a group named after its id, blue, neither pinned nor collapsed.
 *
 * @param id - The group's id.
 * @param changes - What differs from that.
 * @returns The group.
 */
export const group = (id: string, changes: Partial<TabGroup> = {}): TabGroup => ({
  id,
  name: id,
  color: "blue",
  pinned: false,
  collapsed: false,
  ...changes,
});

/**
 * Makes a workspace from short names of tabs: `a` for a tab, `a*` for a pinned one, `a@g` for
 * one in group `g`, and `a*@g` for one in a pinned group. Groups that are not given are made.
 *
 * @param names - The tabs, in order. The first one is in front.
 * @param groups - Groups that differ from those {@link group} makes.
 * @returns The workspace.
 */
export function layout(names: readonly string[], groups: readonly TabGroup[] = []): Workspace {
  const tabs = names.map((name) => {
    const [head = "", groupId] = name.split("@");
    const id = head.replace("*", "");
    return tab(id, { pinned: head.endsWith("*"), ...(groupId ? { groupId } : {}) });
  });
  const groupIds = [...new Set(tabs.flatMap((each) => (each.groupId ? [each.groupId] : [])))];
  const all = groupIds.map((id) => {
    const given = groups.find((each) => each.id === id);
    return given ?? group(id, { pinned: tabs.find((each) => each.groupId === id)?.pinned ?? false });
  });
  return { tabs, groups: all, activeId: tabs[0]?.id ?? null };
}

/**
 * Returns the short names of the tabs in order, as {@link layout} takes them.
 *
 * @param workspace - The workspace.
 * @returns The short names.
 */
export const placed = (workspace: Workspace): string[] =>
  workspace.tabs.map(({ id, pinned, groupId }) => `${id}${pinned ? "*" : ""}${groupId ? `@${groupId}` : ""}`);

/**
 * Makes a tab that compares the files of two tabs side by side.
 *
 * @param id - The tab's id.
 * @param leftId - The tab shown on the left.
 * @param rightId - The tab shown on the right.
 * @returns The tab.
 */
export const comparison = (id: string, leftId: string, rightId: string): Tab => ({
  id,
  name: `${leftId}.xml ↔ ${rightId}.xml`,
  location: { kind: "compare", leftId, rightId, layout: "split", text: "formatted" },
  pinned: false,
});
