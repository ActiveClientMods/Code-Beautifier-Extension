/**
 * The sample with 40 levels of nesting.
 *
 * @packageDocumentation
 */

/**
 * Creates the file with 40 levels of nesting.
 *
 * @returns The text of the file.
 */
export function deepNestingSample(): string {
  const depth = 40
  const lines = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- ${depth} levels of nesting. Try folding to a depth with the buttons 1 to 5, and Alt+click on an arrow. -->`,
  ]
  for (let i = 0; i < depth; i++) {
    const marker = i === depth / 2 ? ` marker="halfway"` : ""
    lines.push(`${"  ".repeat(i)}<level${i + 1} level="${i + 1}"${marker}>`)
    if (i % 7 === 3) lines.push(`${"  ".repeat(i + 1)}<sibling note="leaf next to level ${i + 2}"/>`)
  }
  lines.push(`${"  ".repeat(depth)}<bottom>You found the bottom.</bottom>`)
  for (let i = depth - 1; i >= 0; i--) lines.push(`${"  ".repeat(i)}</level${i + 1}>`)
  return lines.join("\n") + "\n"
}
