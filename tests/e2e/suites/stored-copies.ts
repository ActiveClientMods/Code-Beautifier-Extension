/**
 * Stored copies of files, and the notes of tabs whose file moved, changed or can't be read.
 *
 * @packageDocumentation
 */
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser } from "puppeteer-core"
import { openExtensionPage } from "../../tools/browser.ts"
import { clickAction, SELECTOR, sleep } from "../page.ts"
import { OUT_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

/**
 * Checks stored copies of the files in tabs: a file is stored when its tab shows it, a file that
 * changed shows its copy with a note and a mark, the file as it is now opens in a new tab or in
 * place of the copy, a file that is gone shows its copy, closing a tab deletes its copy, and the
 * settings page counts and clears them.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testStoredCopies(browser: Browser, report: Report): Promise<void> {
  const name = "stored copies"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the workspace read files by their address")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const page = await browser.newPage()
  page.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(page, "workspace.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    return
  }
  // The file is changed and then deleted on disk by the test itself
  const file = path.join(OUT_DIR, "stored-copy-invoice.xml")
  fs.writeFileSync(file, "<Invoice><ID>A-1</ID></Invoice>\n")

  // The text of each stored copy, by the id of its tab, read the way the workspace stores them
  const storedCopies = (): Promise<Record<string, string>> =>
    page.evaluate(
      () =>
        new Promise<Record<string, string>>((resolve, reject) => {
          const request = indexedDB.open("code-language-beautifier")
          request.addEventListener("error", () => {
            reject(new Error("The database could not be opened"))
          })
          request.addEventListener("success", () => {
            const db = request.result
            if (!db.objectStoreNames.contains("file-copies")) {
              db.close()
              resolve({})
              return
            }
            const store = db.transaction("file-copies").objectStore("file-copies")
            const keys = store.getAllKeys()
            const values = store.getAll()
            store.transaction.addEventListener("complete", () => {
              db.close()
              const texts = values.result.map((value) => (value as { text: string }).text)
              resolve(
                Object.fromEntries(
                  keys.result.map((key, index) => [typeof key === "string" ? key : "?", texts[index] ?? ""]),
                ),
              )
            })
          })
        }),
    )
  const shownTree = `${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`
  const shownText = (): Promise<string> => page.$eval(shownTree, (tree) => tree.textContent).catch(() => "")
  const shows = (text: string): Promise<unknown> =>
    page.waitForFunction(
      (selector, expected) => document.querySelector(selector)?.textContent.includes(expected) === true,
      {},
      shownTree,
      text,
    )
  const marks = (): Promise<string> =>
    page.$$eval(SELECTOR.tab, (tabs) => tabs.map((tab) => (tab as HTMLElement).dataset["mark"] ?? "-").join(", "))
  const shownNote = `${SELECTOR.view}:not([hidden]) ${SELECTOR.copyNote}`
  const noteTitle = (): Promise<string> => page.$eval(`${shownNote} h2`, (title) => title.textContent).catch(() => "")

  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ settings: { keepFileCopies: true }, workspace })
    },
    {
      tabs: [{ id: "a", name: "invoice.xml", location: { kind: "url", url: pathToFileURL(file).href }, pinned: false }],
      activeId: "a",
    },
  )
  await page.reload()
  await shows("A-1")
  await sleep(300)
  const first = await storedCopies()
  check("the file a tab shows is stored", first["a"]?.includes("A-1") === true, JSON.stringify(first))

  fs.writeFileSync(file, "<Invoice><ID>B-2</ID></Invoice>\n")
  await page.reload()
  await page.waitForSelector(shownNote)
  check(
    "a file that changed shows its stored copy, says so and marks its tab",
    (await noteTitle()) === "invoice.xml changed since it was stored" &&
      (await shownText()).includes("A-1") &&
      (await marks()) === "stored-copy",
    `${await noteTitle()} · ${await marks()}`,
  )
  await sleep(500)
  await page.screenshot({ path: path.join(OUT_DIR, "stored-copy.png") })

  await page.click(`${shownNote} [data-action="open-file-now-in-new-tab"]`)
  await shows("B-2")
  check(
    "the file as it is now opens in a new tab, and the copy stays in its own",
    (await page.$$(SELECTOR.tab)).length === 2 && (await marks()) === "stored-copy, -",
    await marks(),
  )

  await page.click(`${SELECTOR.tab}:nth-child(1)`)
  await shows("A-1")
  await page.click(`${shownNote} [data-action="show-file-now"]`)
  await shows("B-2")
  await sleep(300)
  const replaced = await storedCopies()
  check(
    "Show the file as it is now takes the place of the copy, which is stored again",
    (await noteTitle()) === "" && (await marks()) === "-, -" && replaced["a"]?.includes("B-2") === true,
    `${await marks()} · ${JSON.stringify(replaced)}`,
  )

  fs.unlinkSync(file)
  await page.reload()
  await page.waitForSelector(shownNote)
  check(
    "a file that is gone shows its stored copy and says so",
    (await noteTitle()) === "invoice.xml can't be read" && (await shownText()).includes("B-2"),
    await noteTitle(),
  )
  await page.click(`${shownNote} [data-action="keep-stored-copy"]`)
  check(
    "Keep the copy takes the note away, and the tab stays marked",
    (await page.$$(SELECTOR.copyNote)).length === 0 && (await marks()).startsWith("stored-copy"),
    await marks(),
  )

  await page.click(`${SELECTOR.tab}:nth-child(1) ${SELECTOR.tabClose}`)
  await sleep(300)
  const afterClose = Object.keys(await storedCopies())
  check("closing a tab deletes its copy", afterClose.length === 1 && !afterClose.includes("a"), afterClose.join())

  const options = await browser.newPage()
  options.on("pageerror", (error) => errors.push(String(error)))
  if (await openExtensionPage(options, "options.html")) {
    const usage = (): Promise<string> =>
      options.$eval(
        '[data-action="clear-file-copies"]',
        (button, row, description) => button.closest(row)?.querySelector(description)?.textContent ?? "",
        SELECTOR.option,
        SELECTOR.optionDescription,
      )
    await options.waitForSelector('[data-action="clear-file-copies"]:not(:disabled)')
    const counted = await usage()
    check("the settings page counts the stored copies", counted === "1 file is stored, 1 KB.", counted)
    await clickAction(options, "clear-file-copies")
    await sleep(300)
    const cleared = await usage()
    check(
      "Clear copies deletes them all",
      cleared === "No copies are stored." && Object.keys(await storedCopies()).length === 0,
      cleared,
    )
    await clickAction(options, "keep-file-copies-off")
    await sleep(300)
    const setting = await options.evaluate(async () => {
      const stored = (await chrome.storage.local.get("settings"))["settings"] as
        { keepFileCopies?: unknown } | undefined
      return stored?.keepFileCopies
    })
    check("copies can be switched off", setting === false, String(setting))
  } else {
    console.log("    skipped the settings page: this browser does not let the test open it")
  }
  await options.close()

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.remove(["settings", "workspace"])
  })
  await page.close()
}
