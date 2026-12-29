import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { WebsitesGroup } from "../../../src/options/websites.ts";
import { ACTION, actionSelector, CHOICE_ROW, choiceAction } from "../../../src/view/actions.ts";

const realChrome = (globalThis as { chrome?: unknown }).chrome;
let origins: string[];
/** What the browser was asked for, in order. */
let asked: string[];
/** Whether the user allows what is asked for. */
let isAllowing: boolean;
/** Whether giving up every website takes the single ones along, as Edge and Chrome do. */
let isTakingAlong: boolean;
let notes: string[];
let group: WebsitesGroup;

/**
 * Finds a control of the group by the name of its action.
 *
 * @param action - The name.
 * @returns The control.
 * @throws When there is none.
 */
function control(action: string): HTMLElement {
  const found = group.element.querySelector<HTMLElement>(`[data-action="${action}"]`);
  if (!found) throw new Error(`No control ${action}`);
  return found;
}

/**
 * Types a website and sends the form.
 *
 * @param text - What is typed.
 */
async function allow(text: string): Promise<void> {
  const field = control(ACTION.siteToAllow) as HTMLInputElement;
  field.value = text;
  field.form?.dispatchEvent(new Event("submit", { cancelable: true }));
  await settled();
}

/** Waits until what was started has run. */
async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
}

/**
 * Lists the websites the group shows.
 *
 * @returns Their names.
 */
function shownSites(): string[] {
  return Array.from(group.element.querySelectorAll("li > span"), (site) => site.textContent);
}

beforeEach(async () => {
  origins = ["file:///*"];
  asked = [];
  isAllowing = true;
  isTakingAlong = false;
  notes = [];
  Object.assign(globalThis, {
    chrome: {
      permissions: {
        getAll: () => Promise.resolve({ origins: [...origins] }),
        request: ({ origins: wanted }: { origins: string[] }) => {
          asked.push(...wanted);
          if (isAllowing) origins.push(...wanted);
          return Promise.resolve(isAllowing);
        },
        remove: ({ origins: given }: { origins: string[] }) => {
          const takesAll = isTakingAlong && given.includes("*://*/*");
          origins = origins.filter((origin) => !given.includes(origin) && !(takesAll && origin.startsWith("*:")));
          return Promise.resolve(true);
        },
      },
    },
  });
  group = new WebsitesGroup((note) => notes.push(note));
  await group.refresh();
});

afterEach(() => {
  Object.assign(globalThis, { chrome: realChrome });
});

describe("the settings of websites", () => {
  test("ask for a website without its port, list it and remove it again", async () => {
    await allow("http://localhost:8080/v1");
    expect(asked).toEqual(["*://localhost/*"]);
    expect(shownSites()).toEqual(["localhost"]);
    expect((control(ACTION.siteToAllow) as HTMLInputElement).value).toBe("");
    control(ACTION.removeSite).click();
    await settled();
    expect(shownSites()).toEqual([]);
    expect(origins).toEqual(["file:///*"]);
  });

  test("keep what was typed when the user doesn't allow it, and say so", async () => {
    isAllowing = false;
    await allow("api.example.com");
    expect(shownSites()).toEqual([]);
    expect((control(ACTION.siteToAllow) as HTMLInputElement).value).toBe("api.example.com");
    expect(notes).toEqual(["Not allowed"]);
  });

  test("ask for nothing when the text names no website", async () => {
    await allow("no site");
    expect(asked).toEqual([]);
    expect((control(ACTION.siteToAllow) as HTMLInputElement).validationMessage).toContain("api.example.com");
  });

  test.each([false, true])("switch to every website and back, and keep the single ones (%p)", async (takesAlong) => {
    isTakingAlong = takesAlong;
    await allow("localhost");
    control(choiceAction(CHOICE_ROW.formatResponses, "everywhere")).click();
    await settled();
    expect(asked.at(-1)).toBe("*://*/*");
    expect(control(choiceAction(CHOICE_ROW.formatResponses, "everywhere")).getAttribute("aria-pressed")).toBe("true");
    control(choiceAction(CHOICE_ROW.formatResponses, "allowed")).click();
    await settled();
    expect(origins).toEqual(["file:///*", "*://localhost/*"]);
    expect(shownSites()).toEqual(["localhost"]);
  });

  test("switch back when the user doesn't allow every website", async () => {
    isAllowing = false;
    control(choiceAction(CHOICE_ROW.formatResponses, "everywhere")).click();
    await settled();
    expect(control(choiceAction(CHOICE_ROW.formatResponses, "allowed")).getAttribute("aria-pressed")).toBe("true");
  });

  test("keep the focus on the control that was used", async () => {
    document.body.append(group.element);
    control(ACTION.allowSite).focus();
    await allow("localhost");
    expect(document.activeElement?.matches(actionSelector(ACTION.allowSite))).toBe(true);
    control(ACTION.removeSite).focus();
    control(ACTION.removeSite).click();
    await settled();
    expect(document.activeElement?.matches(actionSelector(ACTION.siteToAllow))).toBe(true);
    group.element.remove();
  });

  test("offer a website a response asked for, without asking the browser yet", () => {
    document.body.append(group.element);
    group.offer("api.example.com");
    expect((control(ACTION.siteToAllow) as HTMLInputElement).value).toBe("api.example.com");
    expect(document.activeElement?.matches(actionSelector(ACTION.allowSite))).toBe(true);
    expect(asked).toEqual([]);
    group.element.remove();
  });
});
