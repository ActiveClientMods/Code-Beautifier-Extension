/**
 * Returns a count followed by a word, in the plural unless the count is 1.
 *
 * @param count - The count.
 * @param word - The word in the singular.
 * @param plural - The word in the plural, when it is not the singular with an "s".
 * @returns For example "1 element" or "1,234 elements".
 */
export function pluralize(count: number, word: string, plural = `${word}s`): string {
  return `${count.toLocaleString()} ${count === 1 ? word : plural}`
}
