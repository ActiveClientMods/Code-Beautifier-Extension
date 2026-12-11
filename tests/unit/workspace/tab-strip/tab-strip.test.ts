import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { useLanguage } from "../../../../src/shared/i18n.ts"
import { CLASS } from "../../../../src/view/classes.ts"
import type { Tab, TabGroup, Workspace } from "../../../../src/workspace/state/workspace.ts"
import type { TabMark } from "../../../../src/workspace/tab-strip/tab-elements.ts"
import { TabStrip, type TabStripActions } from "../../../../src/workspace/tab-strip/tab-strip.ts"

/** What the strip asked for, in order, such as `activate b` or `move b 0`. */
let asked: string[] = []

/** Records every request of the strip. */
const actions: TabStripActions = {
  activate: (id) => asked.push(`activate ${id}`),
  close: (id) => asked.push(`close ${id}`),
  move: (id, index) => asked.push(`move ${id} ${String(index)}`),
  rename: (id, label) => asked.push(`rename ${id} ${label}`),
  openMenu: (id, place) =>
    asked.push(`menu ${id} ${place instanceof Element ? "element" : `${String(place.x)},${String(place.y)}`}`),
  add: () => asked.push("add"),
  toggleGroup: (id) => asked.push(`toggle ${id}`),
  renameGroup: (id, name) => asked.push(`rename group ${id} ${name}`),
  openGroupMenu: (id, place) =>
    asked.push(`group menu ${id} ${place instanceof Element ? "element" : `${String(place.x)},${String(place.y)}`}`),
  addToGroup: (tabId, groupId) => asked.push(`add ${tabId} to ${groupId}`),
  moveGroup: (id, index) => asked.push(`move group ${id} ${String(index)}`),
}

/**
 * Makes a tab of a file in `C:\data`.
 *
 * @param id - The tab's id, which is also the file's name without `.xml`.
 * @param changes - What differs from that.
 * @returns The tab.
 */
const tab = (id: string, changes: Partial<Tab> = {}): Tab => ({
  id,
  name: `${id}.xml`,
  location: { kind: "url", url: `file:///C:/data/${id}.xml` },
  pinned: false,
  ...changes,
})

/**
 * Draws a strip on the page.
 *
 * @param workspace - The workspace it shows.
 * @param marks - The marks of the tabs.
 * @returns The strip.
 */
function stripOf(workspace: Workspace, marks: ReadonlyMap<string, TabMark> = new Map()): TabStrip {
  const strip = new TabStrip(actions)
  document.body.appendChild(strip.element)
  strip.render(workspace, marks)
  return strip
}

/**
 * Returns the element of a tab.
 *
 * @param id - The tab's id.
 * @returns The element.
 * @throws When the strip has no such tab.
 */
function tabElement(id: string): HTMLElement {
  const element = document.getElementById(`xb-tab-${id}`)
  if (!element) throw new Error(`No tab ${id}`)
  return element
}

/**
 * Presses a key on an element.
 *
 * @param target - Where the key is pressed.
 * @param key - The key.
 * @param modifiers - The keys held with it.
 * @returns Whether the strip handled it.
 */
function press(target: Element, key: string, modifiers: KeyboardEventInit = {}): boolean {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

const THREE: Workspace = { tabs: [tab("p", { pinned: true }), tab("a"), tab("b")], groups: [], activeId: "a" }

beforeAll(() => {
  useLanguage("en")
})

afterEach(() => {
  asked = []
  document.body.replaceChildren()
})

afterAll(() => {
  useLanguage("auto")
})

describe("drawing the tabs", () => {
  test("shows the tabs in order, the one in front selected and the only one in the keyboard's way", () => {
    stripOf(THREE)
    const tabs = Array.from(document.querySelectorAll<HTMLElement>(`.${CLASS.tab}`))
    expect(tabs.map((element) => element.textContent)).toEqual(["p.xml", "a.xml", "b.xml"])
    expect(tabs.map((element) => element.getAttribute("aria-selected"))).toEqual(["false", "true", "false"])
    expect(tabs.map((element) => element.tabIndex)).toEqual([-1, 0, -1])
    expect(tabs.map((element) => element.getAttribute("role"))).toEqual(["tab", "tab", "tab"])
    expect(tabs[1]?.getAttribute("aria-controls")).toBe("xb-panel-a")
    expect(document.querySelector(`.${CLASS.tabList}`)?.getAttribute("role")).toBe("tablist")
  })

  test("pins a tab without a close button, and gives the others one", () => {
    stripOf(THREE)
    expect(tabElement("p").dataset["pinned"]).toBe("true")
    expect(tabElement("p").querySelector(`.${CLASS.tabClose}`)).toBeNull()
    expect(tabElement("a").querySelector(`.${CLASS.tabClose}`)).not.toBeNull()
  })

  test("marks a tab whose file can't be read, but not one being read", () => {
    stripOf(
      THREE,
      new Map<string, TabMark>([
        ["a", "unreadable"],
        ["b", "loading"],
      ]),
    )
    expect(tabElement("a").dataset["mark"]).toBe("unreadable")
    expect(tabElement("a").querySelector(`.${CLASS.tabMark}`)).not.toBeNull()
    expect(tabElement("b").dataset["mark"]).toBe("loading")
    expect(tabElement("b").querySelector(`.${CLASS.tabMark}`)).toBeNull()
    expect(tabElement("p").dataset["mark"]).toBeUndefined()
  })

  test("marks a tab that shows a stored copy of its file, and says so in its tooltip", () => {
    stripOf(THREE, new Map<string, TabMark>([["a", "stored-copy"]]))
    expect(tabElement("a").dataset["mark"]).toBe("stored-copy")
    expect(tabElement("a").querySelector(`.${CLASS.tabMark}`)).not.toBeNull()
    expect(tabElement("a").title).toBe("a.xml\nC:/data/a.xml\nShows a stored copy")
  })

  test("tells where each file is in its tooltip, and why it can't be read", () => {
    stripOf(
      {
        tabs: [
          tab("p", { pinned: true, location: { kind: "url", url: "file:///C:/my%20data/p.xml" } }),
          tab("h", { location: { kind: "handle", key: "h" } }),
          tab("s", { location: { kind: "session" } }),
        ],
        groups: [],
        activeId: "p",
      },
      new Map<string, TabMark>([["p", "unreadable"]]),
    )
    expect(tabElement("p").title).toBe("p.xml\nC:/my data/p.xml\nPinned\np.xml can't be read")
    expect(tabElement("h").title).toBe("h.xml\nOpened from your computer")
    expect(tabElement("s").title).toContain("Kept until this page closes")
  })

  test("shows a comparison with its icon, the names of both files, and what it does in its tooltip", () => {
    stripOf({
      tabs: [
        tab("a"),
        tab("b"),
        {
          id: "x",
          name: "a.xml ↔ b.xml",
          location: { kind: "compare", leftId: "a", rightId: "b", layout: "split", text: "formatted" },
          pinned: false,
        },
      ],
      groups: [],
      activeId: "x",
    })
    expect(tabElement("x").querySelector(`.${CLASS.tabLabel}`)?.textContent).toBe("a.xml ↔ b.xml")
    expect(tabElement("x").querySelector(`.${CLASS.icon}`)).not.toBeNull()
    expect(tabElement("a").querySelector(`.${CLASS.tabLabel}`)?.previousElementSibling).toBeNull()
    expect(tabElement("x").title).toBe("a.xml ↔ b.xml\nCompares the files of two tabs")
  })

  test("tells tabs of files with the same name apart by their folders", () => {
    stripOf({
      tabs: [
        tab("1", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/Temp/A/invoice.xml" } }),
        tab("2", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/Temp/B/invoice.xml" } }),
      ],
      groups: [],
      activeId: "1",
    })
    expect(tabElement("1").textContent).toBe("invoice.xml · A")
    expect(tabElement("2").textContent).toBe("invoice.xml · B")
  })

  test("keeps the element of a tab when it is drawn again, and drops those of closed tabs", () => {
    const strip = stripOf(THREE)
    const element = tabElement("a")
    strip.render({ tabs: [tab("a"), tab("p", { pinned: true })], groups: [], activeId: "p" })
    expect(tabElement("a")).toBe(element)
    expect(document.getElementById("xb-tab-b")).toBeNull()
    expect(Array.from(document.querySelectorAll(`.${CLASS.tab}`), (each) => each.id)).toEqual(["xb-tab-a", "xb-tab-p"])
  })

  test("keeps the keyboard in the strip when the focused tab closes", () => {
    const strip = stripOf(THREE)
    tabElement("b").focus()
    strip.render({ tabs: [tab("p", { pinned: true }), tab("a")], groups: [], activeId: "a" })
    expect(document.activeElement).toBe(tabElement("a"))
  })
})

describe("the pointer", () => {
  test("a click brings a tab to the front", () => {
    stripOf(THREE)
    tabElement("b")
      .querySelector(`.${CLASS.tabLabel}`)
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    expect(asked).toEqual(["activate b"])
  })

  test("the close button closes the tab without bringing it to the front", () => {
    stripOf(THREE)
    tabElement("b").querySelector<HTMLElement>(`.${CLASS.tabClose}`)?.click()
    expect(asked).toEqual(["close b"])
  })

  test("the more button opens the tab's menu under it", () => {
    stripOf(THREE)
    tabElement("a").querySelector<HTMLElement>(`.${CLASS.tabMore}`)?.click()
    expect(asked).toEqual(["menu a element"])
  })

  test("a middle click closes a tab", () => {
    stripOf(THREE)
    tabElement("p").dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true }))
    tabElement("a").dispatchEvent(new MouseEvent("auxclick", { button: 2, bubbles: true }))
    expect(asked).toEqual(["close p"])
  })

  test("a right click opens the tab's menu where the pointer is", () => {
    stripOf(THREE)
    const event = new MouseEvent("contextmenu", { clientX: 40, clientY: 12, bubbles: true, cancelable: true })
    tabElement("b").dispatchEvent(event)
    expect(asked).toEqual(["menu b 40,12"])
    expect(event.defaultPrevented).toBe(true)
  })

  test("+ asks for files", () => {
    stripOf(THREE)
    document.querySelector<HTMLElement>('[data-action="open-files"]')?.click()
    expect(asked).toEqual(["add"])
  })
})

describe("the keyboard", () => {
  test("the arrow keys go to the next or previous tab, around the ends", () => {
    stripOf(THREE)
    expect(press(tabElement("a"), "ArrowRight")).toBe(true)
    press(tabElement("a"), "ArrowLeft")
    press(tabElement("b"), "ArrowRight")
    press(tabElement("p"), "ArrowLeft")
    expect(asked).toEqual(["activate b", "activate p", "activate p", "activate b"])
  })

  test("Home and End go to the first and the last tab", () => {
    stripOf(THREE)
    press(tabElement("a"), "End")
    press(tabElement("a"), "Home")
    expect(asked).toEqual(["activate b", "activate p"])
  })

  test("Delete closes, Enter brings to the front, Shift+F10 and the menu key open the menu", () => {
    stripOf(THREE)
    press(tabElement("b"), "Delete")
    press(tabElement("b"), "Enter")
    press(tabElement("b"), "F10", { shiftKey: true })
    press(tabElement("b"), "ContextMenu")
    expect(asked).toEqual(["close b", "activate b", "menu b element", "menu b element"])
  })

  test("Ctrl+Shift with an arrow moves the tab", () => {
    stripOf(THREE)
    press(tabElement("b"), "ArrowLeft", { ctrlKey: true, shiftKey: true })
    press(tabElement("a"), "ArrowRight", { ctrlKey: true, shiftKey: true })
    expect(asked).toEqual(["move b 1", "move a 2"])
  })

  test("other keys are left alone", () => {
    stripOf(THREE)
    expect(press(tabElement("a"), "x")).toBe(false)
    expect(press(tabElement("a"), "F10")).toBe(false)
    expect(asked).toEqual([])
  })
})

describe("renaming", () => {
  /**
   * Returns the input of the tab being renamed.
   *
   * @returns The input.
   * @throws When no tab is being renamed.
   */
  function renameInput(): HTMLInputElement {
    const input = document.querySelector(`.${CLASS.tabRename}`)
    if (!(input instanceof HTMLInputElement)) throw new Error("No tab is being renamed")
    return input
  }

  test("F2 puts the name in a field, and Enter keeps the new one", () => {
    stripOf(THREE)
    press(tabElement("a"), "F2")
    const input = renameInput()
    expect(input.value).toBe("a.xml")
    expect(document.activeElement).toBe(input)
    input.value = "Order"
    press(input, "Enter")
    expect(asked).toEqual(["rename a Order"])
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull()
    expect(document.activeElement).toBe(tabElement("a"))
  })

  test("starts from the name the tab was given", () => {
    stripOf({ tabs: [tab("a", { label: "Order" })], groups: [], activeId: "a" })
    tabElement("a").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))
    expect(renameInput().value).toBe("Order")
  })

  test("Escape keeps the old name", () => {
    stripOf(THREE)
    press(tabElement("a"), "F2")
    renameInput().value = "Order"
    press(renameInput(), "Escape")
    expect(asked).toEqual([])
    expect(tabElement("a").textContent).toBe("a.xml")
  })

  test("leaving the field keeps the new name", () => {
    stripOf(THREE)
    press(tabElement("a"), "F2")
    const input = renameInput()
    input.value = "Order"
    input.dispatchEvent(new FocusEvent("blur"))
    expect(asked).toEqual(["rename a Order"])
  })

  test("keys typed in the field don't move between or close tabs", () => {
    stripOf(THREE)
    press(tabElement("a"), "F2")
    for (const key of ["Delete", "ArrowLeft", "Home", "End"]) press(renameInput(), key)
    expect(asked).toEqual([])
  })

  test("keeps the field when the strip is drawn again", () => {
    const strip = stripOf(THREE)
    press(tabElement("a"), "F2")
    const input = renameInput()
    strip.render({ ...THREE, activeId: "b" })
    expect(renameInput()).toBe(input)
  })
})

describe("groups", () => {
  const ORDERS: TabGroup = { id: "g", name: "Orders", color: "green", pinned: false, collapsed: false }

  /**
   * Makes a workspace with a pinned tab, the group Orders of two tabs, and a tab after it.
   *
   * @param collapsed - Whether the group is collapsed, which brings the last tab to the front.
   * @returns The workspace.
   */
  const grouped = (collapsed = false): Workspace => ({
    tabs: [tab("p", { pinned: true }), tab("a", { groupId: "g" }), tab("b", { groupId: "g" }), tab("c")],
    groups: [{ ...ORDERS, collapsed }],
    activeId: collapsed ? "c" : "a",
  })

  /**
   * Returns the chip of the group, on its first tab.
   *
   * @returns The chip.
   * @throws When no tab carries a chip.
   */
  function chip(): HTMLElement {
    const element = document.querySelector<HTMLElement>(`.${CLASS.groupChip}`)
    if (!element) throw new Error("No chip")
    return element
  }

  test("puts the chip on the group's first tab, and the group's colour and name on each of its tabs", () => {
    stripOf(grouped())
    expect(tabElement("a").firstElementChild).toBe(chip())
    expect(chip().textContent).toBe("Orders")
    expect(chip().dataset["color"]).toBe("green")
    expect(chip().ariaHidden).toBe("true")
    expect(tabElement("b").querySelector(`.${CLASS.groupChip}`)).toBeNull()
    for (const id of ["a", "b"]) {
      expect(tabElement(id).dataset["color"]).toBe("green")
      expect(tabElement(id).getAttribute("aria-description")).toBe("In the group Orders")
      expect(tabElement(id).title).toContain("In the group Orders")
    }
    expect(tabElement("c").dataset["groupId"]).toBeUndefined()
    expect(tabElement("c").hasAttribute("aria-description")).toBe(false)
  })

  test("shows only the chip of a collapsed group, with how many tabs it holds", () => {
    const strip = stripOf(grouped(true))
    expect(tabElement("a").children).toHaveLength(1)
    expect(chip().textContent).toBe("Orders2")
    expect(tabElement("a").dataset["collapsed"]).toBe("true")
    expect(tabElement("a").getAttribute("aria-expanded")).toBe("false")
    expect(tabElement("a").getAttribute("aria-label")).toBe("Orders, collapsed, 2 tabs")
    expect(tabElement("a").hidden).toBe(false)
    expect(tabElement("b").hidden).toBe(true)
    strip.render(grouped())
    expect(tabElement("a").dataset["collapsed"]).toBeUndefined()
    expect(tabElement("a").hasAttribute("aria-expanded")).toBe(false)
    expect(tabElement("a").hasAttribute("aria-label")).toBe(false)
    expect(tabElement("b").hidden).toBe(false)
  })

  test("drops the chip and colour of a tab that left its group", () => {
    const strip = stripOf(grouped())
    strip.render({ tabs: [tab("p", { pinned: true }), tab("a"), tab("b"), tab("c")], groups: [], activeId: "a" })
    expect(document.querySelector(`.${CLASS.groupChip}`)).toBeNull()
    expect(tabElement("a").dataset["color"]).toBeUndefined()
  })

  test("a click on the chip collapses the group, and on a collapsed group's tab opens it", () => {
    const strip = stripOf(grouped())
    chip().dispatchEvent(new MouseEvent("click", { bubbles: true }))
    tabElement("b")
      .querySelector(`.${CLASS.tabLabel}`)
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    strip.render(grouped(true))
    tabElement("a").dispatchEvent(new MouseEvent("click", { bubbles: true }))
    expect(asked).toEqual(["toggle g", "activate b", "toggle g"])
  })

  test("a double click on the chip counts as one click, and renames nothing", () => {
    stripOf(grouped())
    chip().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }))
    chip().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }))
    chip().dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 }))
    expect(asked).toEqual(["toggle g"])
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull()
  })

  test("a right click on the chip opens the group's menu, and a middle click closes nothing", () => {
    stripOf(grouped())
    chip().dispatchEvent(new MouseEvent("contextmenu", { clientX: 40, clientY: 12, bubbles: true, cancelable: true }))
    chip().dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true }))
    tabElement("b").dispatchEvent(new MouseEvent("contextmenu", { clientX: 9, clientY: 9, bubbles: true }))
    expect(asked).toEqual(["group menu g 40,12", "menu b 9,9"])
  })

  test("the arrow keys pass over hidden tabs and stop on a collapsed group without bringing it to the front", () => {
    stripOf(grouped(true))
    press(tabElement("c"), "ArrowLeft")
    expect(document.activeElement).toBe(tabElement("a"))
    press(tabElement("a"), "ArrowRight")
    press(tabElement("c"), "Home")
    expect(asked).toEqual(["activate c", "activate p"])
  })

  test("the keys of a collapsed group act on the group, and Delete closes nothing", () => {
    stripOf(grouped(true))
    press(tabElement("a"), "Enter")
    press(tabElement("a"), "F10", { shiftKey: true })
    press(tabElement("a"), "Delete")
    press(tabElement("a"), "ArrowRight", { ctrlKey: true, shiftKey: true })
    press(tabElement("a"), "ArrowLeft", { ctrlKey: true, shiftKey: true })
    expect(asked).toEqual(["toggle g", "group menu g element", "move group g 2", "move group g 0"])
  })

  test("F2 on a collapsed group renames the group in place of its chip", () => {
    stripOf(grouped(true))
    press(tabElement("a"), "F2")
    const input = document.querySelector(`.${CLASS.tabRename}`)
    if (!(input instanceof HTMLInputElement)) throw new Error("No field")
    expect(input.value).toBe("Orders")
    expect(input.getAttribute("aria-label")).toBe("Rename group")
    input.value = "Sales"
    press(input, "Enter")
    expect(asked).toEqual(["rename group g Sales"])
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull()
  })

  test("renaming a group keeps its field when the strip is drawn again, and Escape keeps the old name", () => {
    const strip = stripOf(grouped())
    strip.startGroupRename("g")
    const input = document.querySelector(`.${CLASS.tabRename}`)
    strip.render({ ...grouped(), activeId: "b" })
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBe(input)
    if (!(input instanceof HTMLInputElement)) throw new Error("No field")
    press(input, "Escape")
    expect(asked).toEqual([])
    expect(chip().textContent).toBe("Orders")
  })

  test("renames nothing for a group that does not exist", () => {
    const strip = stripOf(grouped())
    strip.startGroupRename("x")
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull()
  })
})

describe("many tabs", () => {
  const SIX: Workspace = { tabs: ["a", "b", "c", "d", "e", "f"].map((id) => tab(id)), groups: [], activeId: "a" }

  /**
   * Returns the row of tabs.
   *
   * @returns The element of the tab list.
   * @throws When the strip is not on the page.
   */
  function list(): HTMLElement {
    const element = document.querySelector<HTMLElement>(`.${CLASS.tabList}`)
    if (!element) throw new Error("No tab list")
    return element
  }

  /**
   * Gives the row a box and a width of its tabs, as the browser would lay them out, with tabs 100 pixels wide.
   *
   * @param width - How wide the row is.
   * @param tabs - How many tabs it holds.
   */
  function layOut(width: number, tabs: number): void {
    const row = list()
    Object.defineProperty(row, "clientWidth", { value: width, configurable: true })
    Object.defineProperty(row, "scrollWidth", { value: Math.max(width, tabs * 100), configurable: true })
    row.getBoundingClientRect = () => new DOMRect(0, 0, width, 32)
    SIX.tabs.forEach(({ id }, index) => {
      tabElement(id).getBoundingClientRect = () => new DOMRect(index * 100 - row.scrollLeft, 0, 100, 32)
    })
  }

  /**
   * Turns the mouse wheel over the row of tabs. happy-dom drops `ctrlKey` and `shiftKey` from the init, so they are set on the event.
   *
   * @param init - How far and how it turns.
   * @returns Whether the strip handled it.
   */
  function wheel(init: WheelEventInit): boolean {
    const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init })
    Object.defineProperty(event, "ctrlKey", { value: init.ctrlKey ?? false })
    Object.defineProperty(event, "shiftKey", { value: init.shiftKey ?? false })
    tabElement("b").dispatchEvent(event)
    return event.defaultPrevented
  }

  test("the strip carries the chosen way", () => {
    const strip = stripOf(SIX)
    expect(strip.element.dataset["manyTabs"]).toBeUndefined()
    for (const mode of ["scroll", "wrap", "shrink"] as const) {
      strip.setManyTabs(mode)
      expect(strip.element.dataset["manyTabs"]).toBe(mode)
    }
  })

  test("the mouse wheel scrolls a row that doesn't fit sideways", () => {
    stripOf(SIX)
    layOut(250, 6)
    expect(wheel({ deltaY: 100 })).toBe(true)
    expect(list().scrollLeft).toBe(100)
    expect(wheel({ deltaY: -60 })).toBe(true)
    expect(list().scrollLeft).toBe(40)
  })

  test("the mouse wheel scrolls by lines and pages", () => {
    stripOf(SIX)
    layOut(250, 6)
    wheel({ deltaY: 3, deltaMode: 1 })
    expect(list().scrollLeft).toBe(120)
    wheel({ deltaY: -1, deltaMode: 2 })
    expect(list().scrollLeft).toBe(-130)
  })

  test("the mouse wheel is left to the browser when the row fits", () => {
    stripOf(SIX)
    layOut(800, 6)
    expect(wheel({ deltaY: 100 })).toBe(false)
    expect(list().scrollLeft).toBe(0)
  })

  test("zooming, Shift and scrolling sideways are left to the browser", () => {
    stripOf(SIX)
    layOut(250, 6)
    expect(wheel({ deltaY: 100, ctrlKey: true })).toBe(false)
    expect(wheel({ deltaY: 100, shiftKey: true })).toBe(false)
    expect(wheel({ deltaX: 40, deltaY: 10 })).toBe(false)
    expect(wheel({ deltaY: 0 })).toBe(false)
    expect(list().scrollLeft).toBe(0)
  })

  test("brings a tab that comes to the front into view", () => {
    const strip = stripOf(SIX)
    layOut(250, 6)
    strip.render({ ...SIX, activeId: "e" })
    expect(list().scrollLeft).toBe(250)
    strip.render({ ...SIX, activeId: "b" })
    expect(list().scrollLeft).toBe(100)
  })

  test("a tab wider than the row is brought into view from its start", () => {
    const strip = stripOf(SIX)
    layOut(60, 6)
    strip.render({ ...SIX, activeId: "c" })
    expect(list().scrollLeft).toBe(200)
  })

  test("leaves the row where the user scrolled it while the same tab stays in front", () => {
    const strip = stripOf(SIX)
    layOut(250, 6)
    strip.render({ ...SIX, activeId: "e" })
    list().scrollLeft = 0
    strip.render({ ...SIX, activeId: "e" })
    expect(list().scrollLeft).toBe(0)
  })

  test("brings the tab in front into view when the way changes", () => {
    const strip = stripOf(SIX)
    layOut(250, 6)
    strip.render({ ...SIX, activeId: "f" })
    list().scrollLeft = 0
    strip.setManyTabs("scroll")
    expect(list().scrollLeft).toBe(350)
  })

  test("brings the tab in front into view once the strip is on the page", () => {
    const strip = new TabStrip(actions)
    strip.render({ ...SIX, activeId: "f" })
    document.body.appendChild(strip.element)
    layOut(250, 6)
    strip.render({ ...SIX, activeId: "f" })
    expect(list().scrollLeft).toBe(350)
  })
})

describe("dragging", () => {
  /**
   * Gives each tab a box 100 pixels wide, side by side, as the browser would lay them out.
   *
   * @param ids - The ids of the tabs, in order.
   */
  function layOut(ids: readonly string[]): void {
    ids.forEach((id, index) => {
      tabElement(id).getBoundingClientRect = () => new DOMRect(index * 100, 0, 100, 32)
    })
  }

  /**
   * Makes a drag event. happy-dom drops `dataTransfer`, `clientX` and `clientY` from the init, so they are set on the event.
   *
   * @param type - The event's type.
   * @param data - What is dragged.
   * @param x - Where the pointer is, in pixels from the left.
   * @param y - Where the pointer is, in pixels from the top.
   * @returns The event.
   */
  function dragEvent(type: string, data: DataTransfer, x = 0, y = 0): DragEvent {
    const event = new DragEvent(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, "dataTransfer", { value: data })
    Object.defineProperty(event, "clientX", { value: x })
    Object.defineProperty(event, "clientY", { value: y })
    return event
  }

  /**
   * Drags a tab and drops it at a place.
   *
   * @param id - The tab's id.
   * @param x - Where it is dropped, in pixels from the left.
   * @param y - Where it is dropped, in pixels from the top.
   */
  function drag(id: string, x: number, y = 0): void {
    const data = new DataTransfer()
    tabElement(id).dispatchEvent(dragEvent("dragstart", data))
    const list = document.querySelector(`.${CLASS.tabList}`)
    list?.dispatchEvent(dragEvent("dragover", data, x, y))
    list?.dispatchEvent(dragEvent("drop", data, x, y))
    tabElement(id).dispatchEvent(dragEvent("dragend", data))
  }

  test("drops a tab before the tab whose middle is right of the pointer", () => {
    stripOf(THREE)
    layOut(["p", "a", "b"])
    drag("b", 120)
    drag("p", 160)
    expect(asked).toEqual(["move b 1", "move p 1"])
  })

  test("drops a tab at the end when the pointer is right of every middle", () => {
    stripOf(THREE)
    layOut(["p", "a", "b"])
    drag("a", 290)
    expect(asked).toEqual(["move a 2"])
  })

  test("clears the line that showed where the tab would go", () => {
    stripOf(THREE)
    layOut(["p", "a", "b"])
    drag("b", 120)
    expect(document.querySelectorAll(`.${CLASS.dropBefore}, .${CLASS.dropAfter}, .${CLASS.tabDragged}`)).toHaveLength(0)
  })

  describe("in more rows", () => {
    const FIVE: Workspace = { tabs: ["a", "b", "c", "d", "e"].map((id) => tab(id)), groups: [], activeId: "a" }

    /** Lays out a, b and c in the first row and d and e in the second, 34 pixels lower. */
    function layOutRows(): void {
      FIVE.tabs.forEach(({ id }, index) => {
        tabElement(id).getBoundingClientRect = () => new DOMRect((index % 3) * 100, Math.floor(index / 3) * 34, 100, 32)
      })
    }

    test("drops a tab into the row under the pointer", () => {
      stripOf(FIVE)
      layOutRows()
      drag("a", 60, 40)
      drag("e", 120, 10)
      expect(asked).toEqual(["move a 3", "move e 1"])
    })

    test("drops a tab right of a row's last tab before the first tab of the next row", () => {
      stripOf(FIVE)
      layOutRows()
      drag("e", 290, 10)
      expect(asked).toEqual(["move e 3"])
    })

    test("shows the line after the row's last tab, not before the next row's first one", () => {
      stripOf(FIVE)
      layOutRows()
      const data = new DataTransfer()
      tabElement("e").dispatchEvent(dragEvent("dragstart", data))
      document.querySelector(`.${CLASS.tabList}`)?.dispatchEvent(dragEvent("dragover", data, 290, 10))
      expect(tabElement("c").classList.contains(CLASS.dropAfter)).toBe(true)
      expect(document.querySelectorAll(`.${CLASS.dropBefore}`)).toHaveLength(0)
    })

    test("a pointer between two rows drops into the upper one, and above all rows into the first", () => {
      stripOf(FIVE)
      layOutRows()
      drag("e", 120, 33)
      drag("e", 20, -10)
      expect(asked).toEqual(["move e 1", "move e 0"])
    })

    test("a pointer below the last row drops into it", () => {
      stripOf(FIVE)
      layOutRows()
      drag("a", 290, 80)
      expect(asked).toEqual(["move a 4"])
    })
  })

  describe("with groups", () => {
    const GROUPED: Workspace = {
      tabs: [tab("a", { groupId: "g" }), tab("b", { groupId: "g" }), tab("c"), tab("d")],
      groups: [{ id: "g", name: "Orders", color: "blue", pinned: false, collapsed: false }],
      activeId: "c",
    }

    /**
     * Returns the chip of the group.
     *
     * @returns The chip.
     * @throws When no tab carries a chip.
     */
    function chip(): HTMLElement {
      const element = document.querySelector<HTMLElement>(`.${CLASS.groupChip}`)
      if (!element) throw new Error("No chip")
      return element
    }

    /**
     * Drags something and drops it onto an element, at a place.
     *
     * @param from - What is dragged: a tab, or a chip.
     * @param onto - Where it is dropped.
     * @param x - Where it is dropped, in pixels from the left.
     */
    function dragOnto(from: Element, onto: Element, x: number): void {
      const data = new DataTransfer()
      from.dispatchEvent(dragEvent("dragstart", data))
      onto.dispatchEvent(dragEvent("dragover", data, x))
      onto.dispatchEvent(dragEvent("drop", data, x))
      from.dispatchEvent(dragEvent("dragend", data))
    }

    test("a tab dropped on a chip joins the group", () => {
      stripOf(GROUPED)
      layOut(["a", "b", "c", "d"])
      dragOnto(tabElement("d"), chip(), 20)
      expect(asked).toEqual(["add d to g"])
    })

    test("a tab of the group dropped on its own chip only moves", () => {
      stripOf(GROUPED)
      layOut(["a", "b", "c", "d"])
      dragOnto(tabElement("b"), chip(), 20)
      expect(asked).toEqual(["move b 0"])
    })

    test("marks the group a tab would join while it is dragged over the chip", () => {
      stripOf(GROUPED)
      layOut(["a", "b", "c", "d"])
      const data = new DataTransfer()
      tabElement("d").dispatchEvent(dragEvent("dragstart", data))
      chip().dispatchEvent(dragEvent("dragover", data, 20))
      expect(tabElement("a").classList.contains(CLASS.dropInto)).toBe(true)
      expect(tabElement("b").classList.contains(CLASS.dropInto)).toBe(false)
      expect(document.querySelectorAll(`.${CLASS.dropBefore}`)).toHaveLength(0)
      tabElement("d").dispatchEvent(dragEvent("dragend", data))
      expect(tabElement("a").classList.contains(CLASS.dropInto)).toBe(false)
    })

    test("the chip drags the group with its tabs", () => {
      stripOf(GROUPED)
      layOut(["a", "b", "c", "d"])
      const list = document.querySelector(`.${CLASS.tabList}`) ?? document.body
      dragOnto(chip(), list, 390)
      expect(asked).toEqual(["move group g 2"])
    })

    test("a group dropped onto itself stays", () => {
      stripOf(GROUPED)
      layOut(["a", "b", "c", "d"])
      const list = document.querySelector(`.${CLASS.tabList}`) ?? document.body
      dragOnto(chip(), list, 160)
      expect(asked).toEqual([])
    })

    test("shows the line after the last tab that is not hidden", () => {
      stripOf({
        tabs: [tab("c"), tab("a", { groupId: "g" }), tab("b", { groupId: "g" })],
        groups: [{ id: "g", name: "Orders", color: "blue", pinned: false, collapsed: true }],
        activeId: "c",
      })
      layOut(["c", "a"])
      const data = new DataTransfer()
      tabElement("c").dispatchEvent(dragEvent("dragstart", data))
      document.querySelector(`.${CLASS.tabList}`)?.dispatchEvent(dragEvent("dragover", data, 290))
      expect(tabElement("a").classList.contains(CLASS.dropAfter)).toBe(true)
      expect(tabElement("b").classList.contains(CLASS.dropAfter)).toBe(false)
    })
  })
})
