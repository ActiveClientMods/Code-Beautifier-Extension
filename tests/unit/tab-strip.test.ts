import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { useLanguage } from "../../src/i18n.ts"
import { CLASS } from "../../src/view/classes.ts"
import type { Tab, Workspace } from "../../src/workspace/state.ts"
import { type TabMark, TabStrip, type TabStripActions } from "../../src/workspace/tab-strip.ts"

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
   * Makes a drag event. happy-dom drops `dataTransfer` and `clientX` from the init, so they are set on the event.
   *
   * @param type - The event's type.
   * @param data - What is dragged.
   * @param x - Where the pointer is, in pixels from the left.
   * @returns The event.
   */
  function dragEvent(type: string, data: DataTransfer, x = 0): DragEvent {
    const event = new DragEvent(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, "dataTransfer", { value: data })
    Object.defineProperty(event, "clientX", { value: x })
    return event
  }

  /**
   * Drags a tab and drops it at a place.
   *
   * @param id - The tab's id.
   * @param x - Where it is dropped, in pixels from the left.
   */
  function drag(id: string, x: number): void {
    const data = new DataTransfer()
    tabElement(id).dispatchEvent(dragEvent("dragstart", data))
    const list = document.querySelector(`.${CLASS.tabList}`)
    list?.dispatchEvent(dragEvent("dragover", data, x))
    list?.dispatchEvent(dragEvent("drop", data, x))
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
})
