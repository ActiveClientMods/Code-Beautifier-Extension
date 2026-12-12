/**
 * The names the tabs show, which tell tabs of files with the same name apart.
 *
 * @packageDocumentation
 */

import { comparisonOf, type Tab, type TabLocation } from "./workspace";

/**
 * Returns what each tab shows as its name. Tabs with the same name add the folder of their
 * file, and tabs that still have the same name are numbered. A comparison that was not renamed
 * shows the names of both its files.
 *
 * @param tabs - The tabs, in order.
 * @returns The name of each tab, by its id.
 */
export function tabLabels(tabs: readonly Tab[]): Map<string, string> {
  const files = tabs.filter((tab) => !comparisonOf(tab));
  const names = files.map((tab) => tab.label ?? tab.name);
  const fileLabels = numbered(
    files.map((tab, index) => {
      const name = names[index] ?? tab.name;
      const folder = tab.label === undefined ? folderOf(tab.location) : undefined;
      const isShared = names.filter((other) => other === name).length > 1;
      return [tab.id, isShared && folder ? `${name} · ${folder}` : name];
    }),
  );
  const labelOf = (id: string): string => fileLabels.get(id) ?? "?";
  const comparisonLabels = numbered(
    tabs.flatMap((tab): [string, string][] => {
      const comparison = comparisonOf(tab);
      if (!comparison) return [];
      return [[tab.id, tab.label ?? `${labelOf(comparison.leftId)} ↔ ${labelOf(comparison.rightId)}`]];
    }),
  );
  return new Map(tabs.map((tab) => [tab.id, fileLabels.get(tab.id) ?? comparisonLabels.get(tab.id) ?? tab.name]));
}

/**
 * Numbers the labels that are given more than once, from the second one on.
 *
 * @param labels - The ids and labels, in order.
 * @returns The labels by their ids, such as `invoice.xml (2)` for the second `invoice.xml`.
 */
function numbered(labels: readonly (readonly [string, string])[]): Map<string, string> {
  const seen = new Map<string, number>();
  return new Map(
    labels.map(([id, label]) => {
      const count = (seen.get(label) ?? 0) + 1;
      seen.set(label, count);
      return [id, count === 1 ? label : `${label} (${String(count)})`];
    }),
  );
}

/**
 * Returns the name of the folder a tab's file is in.
 *
 * @param location - Where the file is read from.
 * @returns The folder's name, or undefined if the file has no address.
 */
function folderOf(location: TabLocation): string | undefined {
  if (location.kind !== "url") return undefined;
  const segments = location.url.split(/[?#]/)[0]?.split("/") ?? [];
  const folder = segments.at(-2);
  if (!folder || folder === "file:") return undefined;
  try {
    return decodeURIComponent(folder);
  } catch {
    return folder;
  }
}
