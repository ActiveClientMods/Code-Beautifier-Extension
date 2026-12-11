/**
 * Copying a sample: Copy, its line numbers and rows, and Copy element.
 *
 * @packageDocumentation
 */
import fs from "node:fs"
import { firstDifference } from "../formats.ts"
import { clickAction, copyToClipboard, readClipboard, SELECTOR, sleep } from "../page.ts"
import type { ExpectedContent, OpenedSample } from "./opened-sample.ts"

/**
 * Checks that Copy gives text that parses back to the same content, and writes it to the test output.
 *
 * @param sample - The open sample.
 * @param expected - What an independent parse of the file found.
 */
export async function checkCopy(sample: OpenedSample, expected: ExpectedContent): Promise<void> {
  const { page, check, format, extension, out } = sample
  const copied = await copyToClipboard(page)
  const back = await format.describe(copied)
  check("Copy output is well-formed", back.ok, back.ok ? "" : back.error)
  if (back.ok) {
    check(
      "Copy output has the same content",
      back.canon === expected.canon,
      firstDifference(expected.canon, back.canon),
    )
  }
  fs.writeFileSync(out(`copy.${extension}`), copied)
  await checkLineNumbers(sample, copied)
}

/**
 * Checks that each line number points at the same line of the copied text.
 *
 * @param sample - The open sample.
 * @param copied - The text Copy gave.
 */
async function checkLineNumbers(sample: OpenedSample, copied: string): Promise<void> {
  const { page, check } = sample
  const numbered = await page.evaluate((s) => {
    const labels = [s.foldToggle, s.foldedMore, s.foldedClosingTag, s.attachment, s.subLine].join(", ")
    return Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} ${s.line}[data-line]`))
      .filter((line) => line.querySelector(s.more) === null)
      .map((line) => {
        const copy = line.cloneNode(true) as HTMLElement
        for (const label of copy.querySelectorAll(labels)) label.remove()
        return { number: Number(line.dataset["line"]), text: copy.textContent.trim() }
      })
  }, SELECTOR)
  const copiedLines = copied.split("\n")
  const wrong = numbered.filter(({ number, text }) => copiedLines[number - 1]?.trim() !== text)
  check(
    "line numbers match the lines of the copied text",
    numbered.length > 0 && wrong.length === 0,
    wrong
      .slice(0, 2)
      .map(({ number, text }) => `${number}: "${text}" vs "${copiedLines[number - 1]?.trim() ?? ""}"`)
      .join(" | "),
  )
}

/**
 * Checks that each numbered line in view has a row of its own, empty ones too.
 *
 * @param sample - The open sample.
 */
export async function checkRows(sample: OpenedSample): Promise<void> {
  const { page, check } = sample
  const sharedRows = await page.evaluate((s) => {
    window.scrollTo({ top: 0, behavior: "instant" })
    const tops = Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} [data-line]`), (line) => ({
      number: line.dataset["line"] ?? "",
      box: line.getBoundingClientRect(),
    }))
      .filter(({ box }) => box.width > 0 && box.top >= 0 && box.top < window.innerHeight)
      .map(({ number, box }) => ({ number, top: box.top }))
    return tops.filter((line, index) => index > 0 && line.top === tops[index - 1]?.top).map(({ number }) => number)
  }, SELECTOR)
  check("each numbered line has a row of its own", sharedRows.length === 0, sharedRows.slice(0, 5).join(", "))
}

/**
 * Checks that Copy element on the first top-level entry gives text that parses.
 *
 * @param sample - The open sample.
 */
export async function checkCopyElement(sample: OpenedSample): Promise<void> {
  const { page, check, format } = sample
  await page.evaluate((s) => {
    const root = document.querySelector(`${s.tree} > ${s.element}`)
    const opening = root?.querySelector<HTMLElement>(s.openingLine)
    opening?.click()
    if (!root?.classList.contains(s.selected.slice(1))) opening?.click()
  }, SELECTOR)
  await clickAction(page, "copy-element")
  await sleep(150)
  const element = await format.describe(await readClipboard(page))
  check("Copy element output is well-formed", element.ok, element.ok ? "" : element.error)
}
