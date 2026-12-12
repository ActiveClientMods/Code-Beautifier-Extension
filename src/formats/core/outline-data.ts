import type { OutlineNode } from "./outline-node";

/**
 * Returns the data of an entry of an outline, out of the data of the whole file.
 *
 * @param node - The entry.
 * @param data - The data of the file: the value of its document, or a list with the value of
 *   each document for a file with several.
 * @returns The entry's data, or undefined if the file's data has no such place.
 */
export function dataAt(node: OutlineNode, data: unknown): unknown {
  const path: OutlineNode[] = [];
  for (let current: OutlineNode | null = node; current; current = current.parent) path.unshift(current);
  let value = data;
  for (const step of path) {
    // Documents are counted from 1
    const key = step.kind === "document" && typeof step.key === "number" ? step.key - 1 : step.key;
    if (key === null) continue;
    if (value === null || typeof value !== "object" || !Object.hasOwn(value, key)) return undefined;
    value = (value as Record<string | number, unknown>)[key];
  }
  return value;
}

/**
 * Returns the text of an entry whose data is a single value, such as a string or a number.
 *
 * @remarks
 * Strings are given as they read, without quotes, escapes or the indentation of a block.
 * Numbers, booleans and null are given as written in the file, so `1.50` stays `1.50`. A list
 * item written as `- name: web` gives the value of its first key, which is on its line.
 *
 * @param node - The entry.
 * @param data - The entry's data, from {@link dataAt}.
 * @returns The text, or null if the entry holds a map or a list.
 */
export function scalarText(node: OutlineNode, data: unknown): string | null {
  let value = data;
  const key = node.mergedKey;
  if (key !== null && value !== null && typeof value === "object" && Object.hasOwn(value, key)) {
    value = (value as Record<string, unknown>)[key];
  }
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint" || typeof value === "boolean" || value === null) {
    return node.value ?? String(value);
  }
  return null;
}
