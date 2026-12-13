import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { useLanguage } from "../../../src/shared/i18n.ts";
import { JSON_LANGUAGE } from "../../../src/formats/json/json-file.ts";
import { SearchHistory } from "../../../src/view/search/search-history.ts";
import { DEFAULT_SETTINGS } from "../../../src/settings/settings.ts";
import { CLASS, HIGHLIGHT } from "../../../src/view/classes.ts";
import { SearchHistoryList } from "../../../src/view/search/search-history-list.ts";
import { showAsPage } from "../../../src/view/page.ts";
import { Viewer } from "../../../src/view/viewer.ts";
import { ACTION, actionSelector } from "../../../src/view/actions.ts";

const TEXT = '{\n  "name": "Ada",\n  "languages": ["en", "de"]\n}\n';

/** The views a test opened, closed after it. */
const opened: Viewer[] = [];

/**
 * Opens a JSON file in a view on the test page.
 *
 * @param fileName - The name of the file.
 * @returns The view, in front.
 */
function openViewer(fileName = "a.json"): Viewer {
  const viewer = new Viewer(JSON_LANGUAGE.read(TEXT, fileName, DEFAULT_SETTINGS), DEFAULT_SETTINGS);
  document.body.appendChild(viewer.element);
  opened.push(viewer);
  return viewer;
}

/**
 * Presses Ctrl+F on the page.
 *
 * @returns Whether a view handled it.
 */
function pressCtrlF(): boolean {
  const event = new KeyboardEvent("keydown", { key: "f", ctrlKey: true, bubbles: true, cancelable: true });
  document.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Returns the search input of a view.
 *
 * @param viewer - The view.
 * @returns The input.
 * @throws When the view has no search input.
 */
function searchInputOf(viewer: Viewer): HTMLInputElement {
  const input = viewer.element.querySelector(`.${CLASS.searchInput}`);
  if (!(input instanceof HTMLInputElement)) throw new Error("The view has no search input");
  return input;
}

/**
 * Searches a view for a text, as typing it and pressing Enter does.
 *
 * @param viewer - The view.
 * @param text - The text.
 */
function search(viewer: Viewer, text: string): void {
  const input = searchInputOf(viewer);
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
}

beforeAll(() => {
  useLanguage("en");
});

afterEach(() => {
  for (const viewer of opened.splice(0)) viewer.dispose();
  document.body.replaceChildren();
  CSS.highlights.clear();
});

afterAll(() => {
  useLanguage("auto");
});

describe("Viewer", () => {
  test("starts in front, shown, and handles the shortcuts", () => {
    const viewer = openViewer();
    expect(viewer.isActive).toBe(true);
    expect(viewer.element.hidden).toBe(false);
    expect(viewer.element.classList.contains(CLASS.view)).toBe(true);
    expect(pressCtrlF()).toBe(true);
    expect(document.activeElement).toBe(searchInputOf(viewer));
  });

  test("goes to the background hidden, and leaves the shortcuts alone there", () => {
    const viewer = openViewer();
    viewer.deactivate();
    expect(viewer.isActive).toBe(false);
    expect(viewer.element.hidden).toBe(true);
    expect(pressCtrlF()).toBe(false);
    expect(document.activeElement).not.toBe(searchInputOf(viewer));
  });

  test("comes back to the front shown, and handles the shortcuts again", () => {
    const viewer = openViewer();
    viewer.deactivate();
    viewer.activate();
    expect(viewer.isActive).toBe(true);
    expect(viewer.element.hidden).toBe(false);
    expect(pressCtrlF()).toBe(true);
  });

  test("only lets the view in front handle the shortcuts", () => {
    const first = openViewer("first.json");
    first.deactivate();
    const second = openViewer("second.json");
    expect(pressCtrlF()).toBe(true);
    expect(document.activeElement).toBe(searchInputOf(second));
    second.deactivate();
    first.activate();
    expect(pressCtrlF()).toBe(true);
    expect(document.activeElement).toBe(searchInputOf(first));
  });

  test("changes nothing when it is sent where it already is", () => {
    const viewer = openViewer();
    viewer.activate();
    expect(viewer.element.hidden).toBe(false);
    viewer.deactivate();
    viewer.deactivate();
    expect(viewer.element.hidden).toBe(true);
    expect(viewer.isActive).toBe(false);
  });

  test("closes for good: leaves the page and the shortcuts, and never comes back", () => {
    const viewer = openViewer();
    viewer.dispose();
    expect(viewer.element.isConnected).toBe(false);
    expect(pressCtrlF()).toBe(false);
    viewer.activate();
    expect(viewer.isActive).toBe(false);
    viewer.dispose();
  });

  test("marks the view, not the page, when Wrap is switched off", () => {
    const viewer = openViewer();
    const wrap = viewer.element.querySelector(actionSelector(ACTION.wrap));
    if (!(wrap instanceof HTMLElement)) throw new Error("The view has no Wrap button");
    wrap.click();
    expect(viewer.element.classList.contains(CLASS.noWrap)).toBe(true);
    expect(document.body.classList.contains(CLASS.noWrap)).toBe(false);
  });

  test("takes its search hits out of the page's highlights in the background and puts them back in front", () => {
    const viewer = openViewer();
    search(viewer, "Ada");
    expect(CSS.highlights.get(HIGHLIGHT.hit)?.size).toBe(1);
    viewer.deactivate();
    expect(CSS.highlights.has(HIGHLIGHT.hit)).toBe(false);
    expect(CSS.highlights.has(HIGHLIGHT.currentHit)).toBe(false);
    viewer.activate();
    expect(CSS.highlights.get(HIGHLIGHT.hit)?.size).toBe(1);
  });

  test("leaves the highlights of the view in front alone when a view in the background is closed", () => {
    const background = openViewer("background.json");
    search(background, "Ada");
    background.deactivate();
    const front = openViewer("front.json");
    search(front, "en");
    const hits = CSS.highlights.get(HIGHLIGHT.hit);
    expect(hits?.size).toBe(1);
    background.dispose();
    expect(CSS.highlights.get(HIGHLIGHT.hit)).toBe(hits);
  });

  test("shows a note right under the toolbar, in place of an earlier one, and takes it away", () => {
    const viewer = openViewer();
    const toolbar = viewer.element.querySelector(`.${CLASS.toolbar}`);
    const first = document.createElement("section");
    const second = document.createElement("section");
    viewer.setNotice(first);
    expect(toolbar?.nextElementSibling).toBe(first);
    viewer.setNotice(second);
    expect(first.isConnected).toBe(false);
    expect(toolbar?.nextElementSibling).toBe(second);
    viewer.setNotice(null);
    expect(second.isConnected).toBe(false);
    expect(toolbar?.nextElementSibling?.classList.contains(CLASS.tree)).toBe(true);
  });
});

describe("showAsPage", () => {
  test("builds the page around the view, with the file's title, the theme and the accent colour", () => {
    const viewer = new Viewer(JSON_LANGUAGE.read(TEXT, "a.json", DEFAULT_SETTINGS), DEFAULT_SETTINGS);
    const page = document.implementation.createHTMLDocument();
    page.documentElement.remove();
    // The test page already has its root, so the new one goes into a page of its own
    Object.assign(document, { appendChild: (node: Node) => page.appendChild(node) });
    try {
      showAsPage(viewer.element, "a.json", { theme: "dark", accent: "teal" });
    } finally {
      Reflect.deleteProperty(document, "appendChild");
    }
    const root = page.documentElement;
    expect(root.classList.contains(CLASS.root)).toBe(true);
    expect(root.style.colorScheme).toBe("dark");
    expect(root.dataset["accent"]).toBe("teal");
    expect(root.querySelector("title")?.textContent).toBe("a.json");
    expect(viewer.element.parentElement?.localName).toBe("body");
    viewer.dispose();
  });
});

describe("SearchHistoryList", () => {
  test("gives each list its own id, so several files can share a page", () => {
    const inputs = [document.createElement("input"), document.createElement("input")];
    const lists = inputs.map(
      (input) =>
        new SearchHistoryList(new SearchHistory("file:///a.json", 5), input, () => {
          // Nothing is chosen in this test
        }),
    );
    const ids = lists.map((list) => list.element.id);
    expect(new Set(ids).size).toBe(2);
    expect(inputs.map((input) => input.getAttribute("aria-controls"))).toEqual(ids);
  });
});
