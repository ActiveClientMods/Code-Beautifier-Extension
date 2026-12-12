/**
 * Copy text, which copies the value of the selected entry as plain text.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { parseAllDocuments } from "yaml";
import { copyToClipboard, SELECTOR } from "../page.ts";
import { SAMPLES_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { openSample } from "./extension-pages.ts";
import { ACTION, actionSelector } from "../../../src/view/actions.ts";

/** Entries whose text Copy text is checked on: the first match of a search, and its text. */
const COPY_TEXT_CASES = [
  { file: "doctype-entities.xml", search: "Crime", text: "Crime & Punishment" },
  { file: "json-features.json", search: '"escapes"', text: 'Tab\tquote " backslash \\ slash / line\nbreak' },
  { file: "github-workflow.yml", search: "run: |", text: "bun run lint\nbun run test:unit\n" },
  { file: "github-workflow.yml", search: "run: >-", text: 'bun run build && node tests/e2e.ts --browser "$BROWSER"' },
  { file: "github-workflow.yml", search: "actions/checkout", text: "actions/checkout@v4" },
  { file: "github-workflow.yml", search: "steps:", text: null },
] as const;

/** Opens a sample in a browser tab of its own and waits until it is shown. */
type OpenFile = (file: string) => Promise<Page>;

/**
 * Selects entries in a few samples and checks what Copy text gives: references, escapes and
 * block scalars resolved, and nothing for entries that hold others. Then checks Copy as JSON and
 * Copy as YAML, which give the same data: the whole file in the toolbar, the selected entry below.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
export async function testCopyText(browser: Browser, report: Report): Promise<void> {
  const name = "copy text";
  console.log(name);
  const check = report.checksOf(name);
  const errors: string[] = [];
  const open: OpenFile = (file) => openSample(browser, errors, file);
  for (const entry of COPY_TEXT_CASES) {
    const page = await open(entry.file);
    await checkCopyText(page, entry, check);
    await page.close();
  }
  await checkJsonOfYaml(open, check);
  await checkYamlOfJson(open, check);
  await checkBrokenFiles(open, check);
  check("no script errors", errors.length === 0, errors.join(" | "));
}

/**
 * Selects the first match of a search and checks what Copy text gives.
 *
 * @param page - The page of the sample.
 * @param entry - What to search for, and the text Copy text should give, or null if it should be off.
 * @param check - Records the checks.
 */
async function checkCopyText(
  page: Page,
  { file, search, text }: (typeof COPY_TEXT_CASES)[number],
  check: Check,
): Promise<void> {
  await selectFirstMatch(page, search);
  const { disabled, title } = await page.$eval(actionSelector(ACTION.copyText), (button) => ({
    disabled: (button as HTMLButtonElement).disabled,
    title: (button as HTMLButtonElement).title,
  }));
  if (text === null) {
    check(`${file}: ${search} has no text of its own`, disabled);
    check(`${file}: ${search} says why Copy text is off`, title.includes("no text of its own"), title);
  } else {
    const copied = disabled ? "" : (await copyToClipboard(page, "copy-text")).replace(/\r\n/g, "\n");
    check(`${file}: ${search} copies its text`, copied === text, JSON.stringify(copied));
  }
}

/**
 * Checks Copy as JSON of a YAML file: for the whole file, and for the selected entry.
 *
 * @param open - Opens a sample.
 * @param check - Records the checks.
 */
async function checkJsonOfYaml(open: OpenFile, check: Check): Promise<void> {
  const k8s = fs.readFileSync(path.join(SAMPLES_DIR, "kubernetes-app.yaml"), "utf8");
  const k8sData = parseAllDocuments(k8s).map((document) => document.toJS() as unknown);
  const yamlPage = await open("kubernetes-app.yaml");
  const entryButtonOff = await yamlPage.$eval(
    actionSelector(ACTION.copyConverted),
    (button) => (button as HTMLButtonElement).disabled,
  );
  check("Copy as JSON for an entry waits for a selection", entryButtonOff);
  const asJson = await copyToClipboard(yamlPage, "copy-file-converted");
  check(
    "Copy as JSON gives every document of the file",
    JSON.stringify(JSON.parse(asJson)) === JSON.stringify(k8sData),
    asJson.slice(0, 200),
  );
  await selectFirstMatch(yamlPage, "containers:");
  const element = parseAllDocuments(await copyToClipboard(yamlPage, "copy-element"))[0]?.toJS() as unknown;
  const entryAsJson = await copyToClipboard(yamlPage, "copy-converted");
  check(
    "Copy as JSON gives the selected entry",
    JSON.stringify(JSON.parse(entryAsJson)) === JSON.stringify(Object.values(element ?? {})[0]),
    entryAsJson.slice(0, 200),
  );
  await yamlPage.close();
}

/**
 * Checks that Copy as YAML of a JSON file gives the same data.
 *
 * @param open - Opens a sample.
 * @param check - Records the checks.
 */
async function checkYamlOfJson(open: OpenFile, check: Check): Promise<void> {
  const api = fs.readFileSync(path.join(SAMPLES_DIR, "api-response.json"), "utf8");
  const jsonPage = await open("api-response.json");
  const asYaml = await copyToClipboard(jsonPage, "copy-file-converted");
  check(
    "Copy as YAML gives the same data",
    JSON.stringify(parseAllDocuments(asYaml)[0]?.toJS()) === JSON.stringify(JSON.parse(api)),
    asYaml.slice(0, 200),
  );
  await jsonPage.close();
}

/**
 * Checks that both Copy as buttons are off in broken files, and say why.
 *
 * @param open - Opens a sample.
 * @param check - Records the checks.
 */
async function checkBrokenFiles(open: OpenFile, check: Check): Promise<void> {
  for (const file of ["broken-json-trailing-comma.json", "broken-yaml-indentation.yaml"]) {
    const broken = await open(file);
    const offWithReason = await broken.$$eval('[data-action^="copy-"][data-action$="converted"]', (buttons) =>
      buttons.map(
        (button) =>
          (button as HTMLButtonElement).disabled && (button as HTMLButtonElement).title.includes("has an error"),
      ),
    );
    check(
      `${file}: both Copy as buttons are off and say why`,
      offWithReason.length === 2 && offWithReason.every(Boolean),
      String(offWithReason),
    );
    await broken.close();
  }
}

/**
 * Searches a file and selects the first match.
 *
 * @param page - The page of the file.
 * @param search - What to search for.
 */
async function selectFirstMatch(page: Page, search: string): Promise<void> {
  await page.click(SELECTOR.searchInput);
  await page.keyboard.type(search);
  await page.keyboard.press("Enter");
  await page.evaluate(
    (s) => document.querySelector<HTMLElement>(`${s.currentMatch}${s.openingLine}`)?.click(),
    SELECTOR,
  );
}
