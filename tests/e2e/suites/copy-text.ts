/**
 * Copy text, which copies the value of the selected entry as plain text.
 *
 * @packageDocumentation
 */
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser, Page } from "puppeteer-core"
import { parseAllDocuments } from "yaml"
import { copyToClipboard, SELECTOR } from "../page.ts"
import { SAMPLES_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

/** Entries whose text Copy text is checked on: the first match of a search, and its text. */
const COPY_TEXT_CASES = [
  { file: "doctype-entities.xml", search: "Crime", text: "Crime & Punishment" },
  { file: "json-features.json", search: '"escapes"', text: 'Tab\tquote " backslash \\ slash / line\nbreak' },
  { file: "github-workflow.yml", search: "run: |", text: "bun run lint\nbun run test:unit\n" },
  { file: "github-workflow.yml", search: "run: >-", text: 'bun run build && node tests/e2e.ts --browser "$BROWSER"' },
  { file: "github-workflow.yml", search: "actions/checkout", text: "actions/checkout@v4" },
  { file: "github-workflow.yml", search: "steps:", text: null },
] as const

/**
 * Selects entries in a few samples and checks what Copy text gives: references, escapes and
 * block scalars resolved, and nothing for entries that hold others.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
export async function testCopyText(browser: Browser, report: Report): Promise<void> {
  const name = "copy text"
  console.log(name)
  const errors: string[] = []
  for (const { file, search, text } of COPY_TEXT_CASES) {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, file)).href)
    await page.waitForSelector(SELECTOR.tree)
    await page.click(SELECTOR.searchInput)
    await page.keyboard.type(search)
    await page.keyboard.press("Enter")
    await page.evaluate(
      (s) => document.querySelector<HTMLElement>(`${s.currentMatch}${s.openingLine}`)?.click(),
      SELECTOR,
    )
    const { disabled, title } = await page.$eval('[data-action="copy-text"]', (button) => ({
      disabled: (button as HTMLButtonElement).disabled,
      title: (button as HTMLButtonElement).title,
    }))
    if (text === null) {
      report.check(name, `${file}: ${search} has no text of its own`, disabled)
      report.check(name, `${file}: ${search} says why Copy text is off`, title.includes("no text of its own"), title)
    } else {
      const copied = disabled ? "" : (await copyToClipboard(page, "copy-text")).replace(/\r\n/g, "\n")
      report.check(name, `${file}: ${search} copies its text`, copied === text, JSON.stringify(copied))
    }
    await page.close()
  }

  // Copy as JSON or YAML gives the same data: the whole file in the toolbar, the selected entry below
  const open = async (file: string): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, file)).href)
    await page.waitForSelector(SELECTOR.tree)
    return page
  }
  const k8s = fs.readFileSync(path.join(SAMPLES_DIR, "kubernetes-app.yaml"), "utf8")
  const k8sData = parseAllDocuments(k8s).map((document) => document.toJS() as unknown)
  const yamlPage = await open("kubernetes-app.yaml")
  const entryButtonOff = await yamlPage.$eval(
    '[data-action="copy-converted"]',
    (button) => (button as HTMLButtonElement).disabled,
  )
  report.check(name, "Copy as JSON for an entry waits for a selection", entryButtonOff)
  const asJson = await copyToClipboard(yamlPage, "copy-file-converted")
  report.check(
    name,
    "Copy as JSON gives every document of the file",
    JSON.stringify(JSON.parse(asJson)) === JSON.stringify(k8sData),
    asJson.slice(0, 200),
  )
  await yamlPage.click(SELECTOR.searchInput)
  await yamlPage.keyboard.type("containers:")
  await yamlPage.keyboard.press("Enter")
  await yamlPage.evaluate(
    (s) => document.querySelector<HTMLElement>(`${s.currentMatch}${s.openingLine}`)?.click(),
    SELECTOR,
  )
  const element = parseAllDocuments(await copyToClipboard(yamlPage, "copy-element"))[0]?.toJS() as unknown
  const entryAsJson = await copyToClipboard(yamlPage, "copy-converted")
  report.check(
    name,
    "Copy as JSON gives the selected entry",
    JSON.stringify(JSON.parse(entryAsJson)) === JSON.stringify(Object.values(element ?? {})[0]),
    entryAsJson.slice(0, 200),
  )
  await yamlPage.close()
  const api = fs.readFileSync(path.join(SAMPLES_DIR, "api-response.json"), "utf8")
  const jsonPage = await open("api-response.json")
  const asYaml = await copyToClipboard(jsonPage, "copy-file-converted")
  report.check(
    name,
    "Copy as YAML gives the same data",
    JSON.stringify(parseAllDocuments(asYaml)[0]?.toJS()) === JSON.stringify(JSON.parse(api)),
    asYaml.slice(0, 200),
  )
  await jsonPage.close()
  for (const file of ["broken-json-trailing-comma.json", "broken-yaml-indentation.yaml"]) {
    const broken = await open(file)
    const offWithReason = await broken.$$eval('[data-action^="copy-"][data-action$="converted"]', (buttons) =>
      buttons.map(
        (button) =>
          (button as HTMLButtonElement).disabled && (button as HTMLButtonElement).title.includes("has an error"),
      ),
    )
    report.check(
      name,
      `${file}: both Copy as buttons are off and say why`,
      offWithReason.length === 2 && offWithReason.every(Boolean),
      String(offWithReason),
    )
    await broken.close()
  }
  report.check(name, "no script errors", errors.length === 0, errors.join(" | "))
}
