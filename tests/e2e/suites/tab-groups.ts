/**
 * Groups of tabs: making, renaming, colouring, collapsing, pinning and closing them.
 *
 * @packageDocumentation
 */
import path from "node:path"
import type { Browser, Page } from "puppeteer-core"
import { SELECTOR, sleep } from "../page.ts"
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts"
import type { Check, Report } from "../report.ts"
import {
  chooseInMenu,
  forgetStored,
  OPEN_MENU,
  openWorkspace,
  restoreWorkspace,
  shownFile,
  storedTab,
  tabNamed,
} from "./extension-pages.ts"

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
  const opened = await openWorkspace(browser)
  if (!opened) return
  const { page, errors } = opened
  const check = report.checksOf(name)
  const sample = (file: string): string => path.join(SAMPLES_DIR, file)
  await restoreWorkspace(page, {
    workspace: {
      tabs: [
        storedTab("a", sample("api-response.json"), true),
        storedTab("b", sample("sample.xml")),
        storedTab("c", sample("yaml-features.yaml")),
        storedTab("d", sample("kubernetes-app.yaml")),
      ],
      activeId: "b",
    },
  })

  await checkMakingGroup(page, check)
  await checkCollapsing(page, check)
  await checkColorAndPin(page, check)
  await checkStoring(page, check)
  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(OPEN_MENU)
  await chooseInMenu(page, "close-group")
  await sleep(200)
  check(
    "Close group closes its tabs",
    (await layout(page)) === "api-response.json*, yaml-features.yaml",
    await layout(page),
  )
  check("a closed group is no longer stored", JSON.stringify(await storedGroups(page)) === "[]")

  check("no script errors", errors.length === 0, errors.join(" | "))
  await forgetStored(page, ["workspace"])
  await page.close()
}

/**
 * Checks making a group from a tab's menu, naming it, and adding another tab to it.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkMakingGroup(page: Page, check: Check): Promise<void> {
  await page.click(await tabNamed(page, "sample.xml"), { button: "right" })
  await page.waitForSelector(OPEN_MENU)
  await chooseInMenu(page, "add-to-new-group")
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
      (await layout(page)) === "api-response.json*, sample.xml@Orders, yaml-features.yaml, kubernetes-app.yaml",
    `${startName} · ${await layout(page)}`,
  )

  await page.click(await tabNamed(page, "kubernetes-app.yaml"), { button: "right" })
  await page.waitForSelector(OPEN_MENU)
  await chooseInMenu(page, "Add to Orders")
  await sleep(200)
  check(
    "Add to a group puts the tab after the group's tabs",
    (await layout(page)) === "api-response.json*, sample.xml@Orders, kubernetes-app.yaml@Orders, yaml-features.yaml",
    await layout(page),
  )
}

/**
 * Checks collapsing a group by its chip, its menu from the keyboard, and opening it with Enter.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkCollapsing(page: Page, check: Check): Promise<void> {
  await page.click(SELECTOR.groupChip)
  await sleep(300)
  check(
    "a click on the chip collapses the group, and a tab outside it comes to the front",
    (await layout(page)) ===
      "api-response.json*, (chip)@Orders, kubernetes-app.yaml@Orders hidden, yaml-features.yaml" &&
      (await shownFile(page)) === "yaml-features.yaml",
    `${await layout(page)} · ${await shownFile(page)}`,
  )
  const chipText = await page.$eval(SELECTOR.groupChip, (chip) => chip.textContent)
  check("a collapsed group's chip shows how many tabs it holds", chipText === "Orders2", chipText)

  const header = `${SELECTOR.tab}[data-collapsed="true"]`
  await page.focus(header)
  await page.keyboard.down("Shift")
  await page.keyboard.press("F10")
  await page.keyboard.up("Shift")
  await page.waitForSelector(OPEN_MENU)
  const menuItems = await page.$$eval(`${OPEN_MENU} [role^="menuitem"]`, (items) =>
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
    (await layout(page)) === "api-response.json*, sample.xml@Orders, kubernetes-app.yaml@Orders, yaml-features.yaml",
    await layout(page),
  )
}

/**
 * Checks giving a group another colour and pinning it from its menu, and takes the screenshots of groups.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkColorAndPin(page: Page, check: Check): Promise<void> {
  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(OPEN_MENU)
  await chooseInMenu(page, "group-color-red")
  await sleep(200)
  const color = await page.$eval(SELECTOR.groupChip, (chip) => (chip as HTMLElement).dataset["color"])
  check("the group's menu gives it another colour", color === "red", color)

  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(OPEN_MENU)
  await chooseInMenu(page, "pin-group")
  await sleep(200)
  check(
    "Pin group pins its tabs and moves them to the end of the pinned tabs",
    (await layout(page)) === "api-response.json*, sample.xml*@Orders, kubernetes-app.yaml*@Orders, yaml-features.yaml",
    await layout(page),
  )

  await page.screenshot({ path: path.join(OUT_DIR, "tab-groups.png"), clip: { x: 0, y: 0, width: 900, height: 90 } })
  await page.click(await tabNamed(page, "yaml-features.yaml"))
  await page.click(SELECTOR.groupChip)
  await page.screenshot({
    path: path.join(OUT_DIR, "tab-groups-collapsed.png"),
    clip: { x: 0, y: 0, width: 900, height: 90 },
  })
}

/**
 * Checks that the group is stored, and comes back as it was left after a reload.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkStoring(page: Page, check: Check): Promise<void> {
  const groups = await storedGroups(page)
  const group: unknown = Array.isArray(groups) && groups.length === 1 ? groups[0] : null
  const { name, color, pinned, collapsed } = (group ?? {}) as Record<string, unknown>
  check(
    "the group is stored with its name, colour, pin and whether it is collapsed",
    name === "Orders" && color === "red" && pinned === true && collapsed === true,
    JSON.stringify(groups),
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  check(
    "after a reload the group comes back as it was left",
    (await layout(page)) ===
      "api-response.json*, (chip)*@Orders, kubernetes-app.yaml*@Orders hidden, yaml-features.yaml" &&
      (await shownFile(page)) === "yaml-features.yaml",
    `${await layout(page)} · ${await shownFile(page)}`,
  )
}

/**
 * Reads the row of tabs: each tab as its name, with `*` when pinned, `@group` when in a group and
 * ` hidden` when hidden. The tab that stands for a collapsed group is named `(chip)`.
 *
 * @param page - The workspace.
 * @returns The tabs, joined by commas.
 */
function layout(page: Page): Promise<string> {
  return page.$$eval(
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
}

/**
 * Reads the stored groups, once the workspace had time to store them.
 *
 * @param page - The workspace.
 * @returns The groups as stored.
 */
async function storedGroups(page: Page): Promise<unknown> {
  await sleep(300)
  return page.evaluate(async () => {
    const stored = (await chrome.storage.local.get("workspace"))["workspace"] as { groups?: unknown } | undefined
    return stored?.groups
  })
}
