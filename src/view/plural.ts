/** Returns a count followed by a word, in the plural unless the count is 1, such as "1 element" or "1,234 elements". */
export function pluralize(count: number, word: string): string {
  return `${count.toLocaleString()} ${word}${count === 1 ? "" : "s"}`
}
