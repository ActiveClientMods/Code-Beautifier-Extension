/**
 * The names the tabs show, which tell tabs of files with the same name apart.
 *
 * @packageDocumentation
 */

import { getLocale } from "../../paraglide/runtime";
import { comparisonOf, type ResponseLocation, type Tab, type TabLocation } from "./workspace";

/**
 * Returns what each tab shows as its name. Tabs with the same name add the folder of their
 * file, or the host or time of their response, and tabs that still have the same name are
 * numbered. A comparison that was not renamed shows the names of both its files.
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
      const namesakes = files.filter((other, at) => other !== tab && names[at] === name);
      if (tab.label !== undefined || namesakes.length === 0) return [tab.id, name];
      const origin = originOf(tab.location, namesakes);
      return [tab.id, origin === undefined ? name : `${name} · ${origin}`];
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
 * Returns what tells a tab apart from those with the same name.
 *
 * @param location - Where the tab's file is read from.
 * @param namesakes - The other tabs with its name.
 * @returns The folder of a file, the host or time of a response, or undefined for other tabs.
 */
function originOf(location: TabLocation, namesakes: readonly Tab[]): string | undefined {
  return location.kind === "response" ? sourceOf(location, namesakes) : folderOf(location);
}

/**
 * Returns the host of a response, or its time when another one with the same name is from that host too.
 *
 * @param response - The response.
 * @param namesakes - The other tabs with its name.
 * @returns The host, such as `api.example.com`, or the time to the second.
 */
function sourceOf({ url, takenAt }: ResponseLocation, namesakes: readonly Tab[]): string {
  const { host } = new URL(url);
  const isSameHost = namesakes.some(
    ({ location }) => location.kind === "response" && new URL(location.url).host === host,
  );
  return isSameHost ? new Intl.DateTimeFormat(getLocale(), { timeStyle: "medium" }).format(takenAt) : host;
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
