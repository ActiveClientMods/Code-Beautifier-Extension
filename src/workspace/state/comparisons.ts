/**
 * Opening a comparison of two tabs, and changing how it shows them.
 *
 * @packageDocumentation
 */

import type { CompareLayout } from "../../diff/rows";
import { replaceTab } from "./rules";
import { activateTab, openTab } from "./tabs";
import { type CompareText, type Comparison, comparisonOf, sidesOf, tabById, type Workspace } from "./workspace";

/**
 * Opens a tab that compares the files of two tabs, after every tab, and brings it to the front.
 * If a tab already compares the two files, either way round, that one comes to the front.
 *
 * @param workspace - The workspace.
 * @param id - The new tab's id.
 * @param leftId - The tab whose file is shown on the left.
 * @param rightId - The tab whose file is shown on the right.
 * @returns The workspace, unchanged if either tab is missing, compares files itself, or both are the same.
 */
export function openComparison(workspace: Workspace, id: string, leftId: string, rightId: string): Workspace {
  const left = tabById(workspace, leftId);
  const right = tabById(workspace, rightId);
  if (!left || !right || left === right || comparisonOf(left) || comparisonOf(right)) return workspace;
  const existing = workspace.tabs.find((tab) => {
    const sides = sidesOf(tab);
    return sides.has(leftId) && sides.has(rightId);
  });
  if (existing) return activateTab(workspace, existing.id);
  const location: Comparison = { kind: "compare", leftId, rightId, layout: "split", text: "formatted" };
  return openTab(workspace, { id, name: `${left.name} ↔ ${right.name}`, location, pinned: false });
}

/**
 * Changes how a tab compares its files.
 *
 * @param workspace - The workspace.
 * @param id - The tab's id.
 * @param changes - The new layout or text, and whether the files swap sides.
 * @returns The workspace, unchanged if the tab is no comparison or nothing changes.
 */
export function changeComparison(
  workspace: Workspace,
  id: string,
  changes: { readonly layout?: CompareLayout; readonly text?: CompareText; readonly swap?: boolean },
): Workspace {
  const tab = tabById(workspace, id);
  const comparison = comparisonOf(tab);
  if (!tab || !comparison) return workspace;
  const { layout = comparison.layout, text = comparison.text, swap = false } = changes;
  if (layout === comparison.layout && text === comparison.text && !swap) return workspace;
  const [leftId, rightId] = swap ? [comparison.rightId, comparison.leftId] : [comparison.leftId, comparison.rightId];
  const names = tab.name.split(" ↔ ");
  const name = swap && names.length === 2 ? names.toReversed().join(" ↔ ") : tab.name;
  return replaceTab(workspace, tab, { ...tab, name, location: { ...comparison, leftId, rightId, layout, text } });
}
