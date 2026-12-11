/**
 * Groups of tabs: making, renaming, colouring, collapsing, pinning and closing them.
 *
 * @packageDocumentation
 */
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser } from "puppeteer-core"
import { openExtensionPage } from "../../tools/browser.ts"
import { SELECTOR, sleep } from "../page.ts"
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

/**
 * Checks groups of tabs in the workspace: making one from a tab's menu and naming it, adding a
 * tab, collapsing and opening it, its colour and pin, its menu from the keyboard, keeping it
 * after a reload, and closing it with its tabs.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testTabGroups(browser: Browser, report: Report): Promise<void> {
  const name = "tab groups"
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
  const urlTab = (id: string, file: string, pinned = false): object => ({
    id,
    name: file,
    location: { kind: "url", url: pathToFileURL(path.join(SAMPLES_DIR, file)).href },
    pinned,
  })
  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    {
      tabs: [
        urlTab("a", "api-response.json", true),
        urlTab("b", "sample.xml"),
        urlTab("c", "yaml-features.yaml"),
        urlTab("d", "kubernetes-app.yaml"),
      ],
      activeId: "b",
    },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)

  // Each tab as `label`, with `*` when pinned, `@group` when in a group and ` hidden` when hidden
  const layout = (): Promise<string> =>
    page.$$eval(
      SELECTOR.tab,
      (elements, chipSelector, labelSelector) => {
        const chips = Array.from(document.querySelectorAll<HTMLElement>(chipSelector))
        const names = new Map(chips.map((chip) => [chip.dataset["groupId"], chip.firstElementChild?.textContent]))
        return elements
          .map((element) => {
            const tab = element as HTMLElement
            const label = tab.querySelector(labelSelector)?.textContent ?? "(chip)"
            const group = tab.dataset["groupId"] ? `@${names.get(tab.dataset["groupId"]) ?? "?"}` : ""
            return `${label}${tab.dataset["pinned"] === "true" ? "*" : ""}${group}${tab.hidden ? " hidden" : ""}`
          })
          .join(", ")
      },
      SELECTOR.groupChip,
      SELECTOR.tabLabel,
    )
  const tabSelector = async (label: string): Promise<string> => {
    const labels = await page.$$eval(
      SELECTOR.tab,
      (elements, labelSelector) => elements.map((tab) => tab.querySelector(labelSelector)?.textContent ?? ""),
      SELECTOR.tabLabel,
    )
    return `${SELECTOR.tab}:nth-child(${String(labels.indexOf(label) + 1)})`
  }
  const openMenu = `${SELECTOR.menu}:popover-open`
  const chooseInMenu = (label: string): Promise<boolean> =>
    page.evaluate(
      (selector, label) => {
        const items = Array.from(document.querySelectorAll<HTMLElement>(`${selector} [role^="menuitem"]`))
        const item = items.find((each) => each.textContent === label || each.dataset["action"] === label)
        item?.click()
        return item !== undefined
      },
      openMenu,
      label,
    )
  const shownFile = (): Promise<string> =>
    page.$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`, (element) => element.textContent).catch(() => "")
  const storedGroups = async (): Promise<unknown> => {
    await sleep(300)
    return page.evaluate(async () => {
      const stored = (await chrome.storage.local.get("workspace"))["workspace"] as { groups?: unknown } | undefined
      return stored?.groups
    })
  }

  await page.click(await tabSelector("sample.xml"), { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("add-to-new-group")
  await page.waitForSelector(SELECTOR.tabRename)
  const startName = await page.$eval(SELECTOR.tabRename, (input) => (input as HTMLInputElement).value)
  await page.keyboard.down("Control")
  await page.keyboard.press("a")
  await page.keyboard.up("Control")
  await page.keyboard.type("Orders")
  await page.keyboard.press("Enter")
  await sleep(200)
  check(
    "New group puts the tab in a group, whose name is ready to change",
    startName === "Group 1" &&
      (await layout()) === "api-response.json*, sample.xml@Orders, yaml-features.yaml, kubernetes-app.yaml",
    `${startName} · ${await layout()}`,
  )

  await page.click(await tabSelector("kubernetes-app.yaml"), { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("Add to Orders")
  await sleep(200)
  check(
    "Add to a group puts the tab after the group's tabs",
    (await layout()) === "api-response.json*, sample.xml@Orders, kubernetes-app.yaml@Orders, yaml-features.yaml",
    await layout(),
  )

  await page.click(SELECTOR.groupChip)
  await sleep(300)
  check(
    "a click on the chip collapses the group, and a tab outside it comes to the front",
    (await layout()) === "api-response.json*, (chip)@Orders, kubernetes-app.yaml@Orders hidden, yaml-features.yaml" &&
      (await shownFile()) === "yaml-features.yaml",
    `${await layout()} · ${await shownFile()}`,
  )
  const chipText = await page.$eval(SELECTOR.groupChip, (chip) => chip.textContent)
  check("a collapsed group's chip shows how many tabs it holds", chipText === "Orders2", chipText)

  const header = `${SELECTOR.tab}[data-collapsed="true"]`
  await page.focus(header)
  await page.keyboard.down("Shift")
  await page.keyboard.press("F10")
  await page.keyboard.up("Shift")
  await page.waitForSelector(openMenu)
  const menuItems = await page.$$eval(`${openMenu} [role^="menuitem"]`, (items) =>
    items.map((item) => (item as HTMLElement).dataset["action"]),
  )
  await page.keyboard.press("Escape")
  await sleep(200)
  const focusBack = await page.evaluate((selector) => document.activeElement?.matches(selector) === true, header)
  check(
    "Shift+F10 on a collapsed group opens the group's menu, and Escape goes back to the group",
    menuItems.includes("expand-group") && menuItems.includes("group-color-red") && focusBack,
    `${menuItems.join(" ")} · focus back: ${String(focusBack)}`,
  )
  await page.focus(header)
  await page.keyboard.press("Enter")
  await sleep(200)
  check(
    "Enter opens a collapsed group",
    (await layout()) === "api-response.json*, sample.xml@Orders, kubernetes-app.yaml@Orders, yaml-features.yaml",
    await layout(),
  )

  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("group-color-red")
  await sleep(200)
  const color = await page.$eval(SELECTOR.groupChip, (chip) => (chip as HTMLElement).dataset["color"])
  check("the group's menu gives it another colour", color === "red", color)

  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("pin-group")
  await sleep(200)
  check(
    "Pin group pins its tabs and moves them to the end of the pinned tabs",
    (await layout()) === "api-response.json*, sample.xml*@Orders, kubernetes-app.yaml*@Orders, yaml-features.yaml",
    await layout(),
  )

  await page.screenshot({ path: path.join(OUT_DIR, "tab-groups.png"), clip: { x: 0, y: 0, width: 900, height: 90 } })

  await page.click(await tabSelector("yaml-features.yaml"))
  await page.click(SELECTOR.groupChip)
  await page.screenshot({
    path: path.join(OUT_DIR, "tab-groups-collapsed.png"),
    clip: { x: 0, y: 0, width: 900, height: 90 },
  })
  const groups = await storedGroups()
  const group: unknown = Array.isArray(groups) && groups.length === 1 ? groups[0] : null
  const { name: groupName, color: groupColor, pinned, collapsed } = (group ?? {}) as Record<string, unknown>
  check(
    "the group is stored with its name, colour, pin and whether it is collapsed",
    groupName === "Orders" && groupColor === "red" && pinned === true && collapsed === true,
    JSON.stringify(groups),
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  check(
    "after a reload the group comes back as it was left",
    (await layout()) === "api-response.json*, (chip)*@Orders, kubernetes-app.yaml*@Orders hidden, yaml-features.yaml" &&
      (await shownFile()) === "yaml-features.yaml",
    `${await layout()} · ${await shownFile()}`,
  )

  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("close-group")
  await sleep(200)
  check("Close group closes its tabs", (await layout()) === "api-response.json*, yaml-features.yaml", await layout())
  check("a closed group is no longer stored", JSON.stringify(await storedGroups()) === "[]")

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })
  await page.close()
}
