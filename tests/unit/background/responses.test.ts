import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { showResponse } from "../../../src/background/responses.ts";

/** What a fake page answers, and what is done to it. */
interface FakePage {
  /** Its content type. */
  contentType: string;
  /** Whether it is shown already. */
  isShown: boolean;
  /** How often it refuses to be asked. */
  refusals: number;
  /** Whether the view can't run in it. */
  refusesView: boolean;
  /** The files that were added and taken out, in order. */
  readonly changes: string[];
}

const TAB = { id: 7, windowId: 1, index: 0, incognito: false, url: "https://api.example.com/v1/users?key=secret" };

let page: FakePage;
const realChrome = (globalThis as { chrome?: unknown }).chrome;

beforeEach(() => {
  page = { contentType: "application/json", isShown: false, refusals: 0, refusesView: false, changes: [] };
  const executeScript = (injection: { files?: string[] }): Promise<{ result?: unknown }[]> => {
    if (injection.files) {
      if (page.refusesView) return Promise.reject(new Error("The page is gone"));
      page.changes.push(...injection.files.map((file) => `+${file}`));
      return Promise.resolve([{}]);
    }
    if (page.refusals-- > 0) return Promise.reject(new Error("Cannot access contents of the page"));
    return Promise.resolve([{ result: { address: TAB.url, contentType: page.contentType, isShown: page.isShown } }]);
  };
  const changeStyles =
    (sign: string) =>
    ({ files }: { files: string[] }): Promise<void> => {
      page.changes.push(...files.map((file) => `${sign}${file}`));
      return Promise.resolve();
    };
  Object.assign(globalThis, {
    chrome: { scripting: { executeScript, insertCSS: changeStyles("+"), removeCSS: changeStyles("-") } },
  });
});

afterEach(() => {
  Object.assign(globalThis, { chrome: realChrome });
});

describe("showResponse", () => {
  test("brings the stylesheet and then the view into a response", async () => {
    expect(await showResponse(TAB)).toBe(true);
    expect(page.changes).toEqual(["+viewer.css", "+content.js"]);
  });

  test("changes nothing on a web page, or on a response that is shown already", async () => {
    page.contentType = "text/html";
    expect(await showResponse(TAB)).toBe(false);
    page.contentType = "application/json";
    page.isShown = true;
    expect(await showResponse(TAB)).toBe(false);
    expect(page.changes).toEqual([]);
  });

  test("asks nothing where the click gave no access, or the page is not from a web server", async () => {
    const { url, ...unknown } = TAB;
    expect(url).toBeDefined();
    expect(await showResponse(unknown)).toBe(false);
    expect(await showResponse({ ...TAB, url: "file:///C:/a.json" })).toBe(false);
  });

  test("asks again when the page does not know of the access yet", async () => {
    page.refusals = 2;
    expect(await showResponse(TAB)).toBe(true);
  });

  test("gives up on a page that keeps refusing", async () => {
    page.refusals = Infinity;
    expect(await showResponse(TAB)).toBe(false);
    expect(page.changes).toEqual([]);
  });

  test("shows the page again as it was when the view can't run in it", async () => {
    page.refusesView = true;
    expect(await showResponse(TAB)).toBe(false);
    expect(page.changes).toEqual(["+viewer.css", "-viewer.css"]);
  });
});
