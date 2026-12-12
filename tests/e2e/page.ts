/**
 * Helpers that act on the pages of the browser: selectors, buttons, the clipboard and waiting
 * for what the page shows.
 *
 * @packageDocumentation
 */
import type { EvaluateFunc, Page } from "puppeteer-core";
import { CLASS } from "../../src/view/classes.ts";
import { ACTION, type Action, actionSelector } from "../../src/view/actions.ts";

/** A CSS selector for every class name of the view, such as `SELECTOR.tree` for `.xb-tree`. */
export const SELECTOR = Object.fromEntries(Object.entries(CLASS).map(([key, name]) => [key, `.${name}`])) as {
  [K in keyof typeof CLASS]: `.${(typeof CLASS)[K]}`;
};

/** A selector for each fixed name of a button, field or menu command, by the same key as in `ACTION`. */
export const ACTION_SELECTOR = Object.fromEntries(
  Object.entries(ACTION).map(([key, action]) => [key, actionSelector(action)]),
) as {
  [K in keyof typeof ACTION]: `[data-action="${(typeof ACTION)[K]}"]`;
};

/** How long a wait for the page gives it before the check that follows reports what it shows, in milliseconds. */
const WAIT_MS = 5000;

/**
 * Waits until an element matches a selector, such as the tree of a page just loaded.
 *
 * @remarks
 * Puppeteer's `waitForSelector` checks a selector with a pseudo-class, such as
 * `:not([hidden])`, once and then only when the page draws a frame. A page in a background tab
 * draws none, so an element that comes after the first check is never seen. This checks again
 * after each change of the page's elements, in the front or not.
 *
 * @param page - The page.
 * @param selector - The element.
 * @param timeout - How long it may take, in milliseconds, or 0 for as long as it takes.
 * @throws When no element matches in time.
 */
export async function waitForElement(page: Page, selector: string, timeout = 30_000): Promise<void> {
  await page.waitForFunction(
    (selector) => document.querySelector(selector) !== null,
    { polling: "mutation", timeout },
    selector,
  );
}

/**
 * Waits until a condition holds in the page. It is checked at once and again after each
 * change of the page's elements, so it suits what the page shows, not where it is scrolled.
 *
 * @remarks
 * It does not throw when the condition never holds: the check that follows then reports what
 * the page shows instead.
 *
 * @param page - The page.
 * @param condition - Runs in the page.
 * @param args - What the condition is given.
 * @returns Whether the condition held in time.
 */
export function waitUntil<Args extends unknown[]>(
  page: Page,
  condition: EvaluateFunc<Args>,
  ...args: Args
): Promise<boolean> {
  return page.waitForFunction(condition, { polling: "mutation", timeout: WAIT_MS }, ...args).then(
    () => true,
    () => false,
  );
}

/**
 * Waits until a value in the extension's local storage matches what is expected: it checks the
 * stored value and each change of it.
 *
 * @remarks
 * Every property that `expected` gives must match, the others may be anything. Arrays match
 * when they are as long and match item by item. Like {@link waitUntil} it does not throw when
 * the value never matches.
 *
 * @param page - A page of the extension.
 * @param key - The stored value, such as `settings`.
 * @param expected - What it is expected to be, or `undefined` to wait until nothing is stored.
 * @returns Whether it matched in time.
 */
export function waitForStored(page: Page, key: string, expected: unknown): Promise<boolean> {
  return page
    .waitForFunction(
      (key, expected, removed) => {
        const matches = (value: unknown, wanted: unknown): boolean => {
          if (Array.isArray(wanted)) {
            return (
              Array.isArray(value) &&
              value.length === wanted.length &&
              wanted.every((item, i) => matches(value[i], item))
            );
          }
          if (wanted !== null && typeof wanted === "object") {
            if (value === null || typeof value !== "object") return false;
            const record = value as Record<string, unknown>;
            return Object.entries(wanted).every(([name, item]) => matches(record[name], item));
          }
          return value === wanted;
        };
        return new Promise<boolean>((resolve) => {
          const check = (value: unknown): void => {
            if (expected === removed ? value !== undefined : !matches(value, expected)) return;
            chrome.storage.onChanged.removeListener(listener);
            resolve(true);
          };
          const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string): void => {
            if (area === "local" && key in changes) check(changes[key]?.newValue);
          };
          // Listening first means no change between the read and the listener is missed
          chrome.storage.onChanged.addListener(listener);
          void chrome.storage.local.get(key).then((items) => {
            check(items[key]);
          });
        });
      },
      { polling: "mutation", timeout: WAIT_MS },
      key,
      expected === undefined ? REMOVED : expected,
      REMOVED,
    )
    .then(
      () => true,
      () => false,
    );
}

/**
 * Waits until the animations running in the page have finished, so a screenshot shows where
 * they end. Animations that run without end are left out, and so are those that follow the
 * scrolling instead of the time, as they end only where the page is scrolled to its end.
 *
 * @param page - The page, which must be in front, as pages behind draw no frames to run them in.
 */
export async function animationsDone(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.timeline === document.timeline && animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

/**
 * Listens for an event of an element, before what causes it is done.
 *
 * @param page - The page.
 * @param selector - The element.
 * @param type - The event, such as `toggle`.
 * @returns A function that waits for the event and tells whether it came in time.
 */
export async function listenFor(page: Page, selector: string, type: string): Promise<() => Promise<boolean>> {
  // The promise is held in an object, as a handle to a promise would wait for it at once
  const holder = await page.evaluateHandle(
    (selector, type) => ({
      event: new Promise<true>((resolve) => {
        document.querySelector(selector)?.addEventListener(
          type,
          () => {
            resolve(true);
          },
          { once: true },
        );
      }),
    }),
    selector,
    type,
  );
  return () =>
    page
      .waitForFunction((holder) => holder.event, { polling: "mutation", timeout: WAIT_MS }, holder)
      .then(
        () => true,
        () => false,
      );
}

/**
 * Waits until a page is closed, such as a tab that closes itself.
 *
 * @param page - The page.
 * @returns Whether it closed in time.
 */
export function waitForClose(page: Page): Promise<boolean> {
  if (page.isClosed()) return Promise.resolve(true);
  const deadline = AbortSignal.timeout(WAIT_MS);
  return new Promise((resolve) => {
    page.once("close", () => {
      resolve(true);
    });
    deadline.addEventListener("abort", () => {
      resolve(false);
    });
  });
}

/** Stands for a value that is not stored, as `undefined` does not reach the page. */
const REMOVED = "\u0000removed";

/**
 * Waits until the page has drawn two more frames, so what it does in a frame after an event,
 * such as after a scroll, is done.
 *
 * @param page - The page, which must be in front, as pages behind draw no frames.
 */
export async function afterFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

/**
 * Clicks the button with the given `data-action`.
 *
 * @param page - The page.
 * @param action - The button's action, such as `expand-all`.
 * @returns Whether the button was found and clicked.
 */
export function clickAction(page: Page, action: Action): Promise<boolean> {
  return page.evaluate((selector) => {
    const button = document.querySelector<HTMLElement>(selector);
    button?.click();
    return button !== null;
  }, actionSelector(action));
}

/**
 * Switches the view between the formatted file and its source, and waits until the view
 * shows, which a cross-fade puts off by a frame.
 *
 * @param page - The page.
 * @param view - The view to show.
 * @returns Whether it shows.
 */
export async function switchView(page: Page, view: "formatted" | "source"): Promise<boolean> {
  const action = view === "formatted" ? ACTION.viewFormatted : ACTION.viewSource;
  await clickAction(page, action);
  return waitUntil(
    page,
    (selector) => document.querySelector(selector)?.getAttribute("aria-pressed") === "true",
    actionSelector(action),
  );
}

/**
 * Counts the elements that match a selector and are shown.
 *
 * @param page - The page.
 * @param selector - Which elements to count.
 * @returns How many are shown.
 */
export function countVisible(page: Page, selector: string): Promise<number> {
  return page.evaluate(
    (selector) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((element) => element.offsetParent !== null)
        .length,
    selector,
  );
}

/**
 * Clicks a copy button and reads what it copied.
 *
 * @remarks
 * The button shows the outcome in its `data-feedback` attribute once the clipboard has the
 * text, so the clipboard is read only then. A copy that comes again while the button still
 * shows the last outcome sets the attribute again, which counts as well.
 *
 * @param page - The page.
 * @param action - The button's action. Copy in the toolbar by default.
 * @returns The copied text, or an empty string if the button is missing or off, or the copy failed.
 */
export async function copyToClipboard(page: Page, action: Action = ACTION.copy): Promise<string> {
  await page.bringToFront();
  const outcome = await page.evaluate((selector) => {
    const button = document.querySelector<HTMLButtonElement>(`button${selector}`);
    if (!button || button.disabled) return Promise.resolve("");
    return new Promise<string>((resolve) => {
      // The reset of an earlier outcome removes the attribute, which is not this copy's outcome
      new MutationObserver((_, observer) => {
        const feedback = button.dataset["feedback"];
        if (feedback === undefined) return;
        observer.disconnect();
        resolve(feedback);
      }).observe(button, { attributeFilter: ["data-feedback"] });
      button.click();
    });
  }, actionSelector(action));
  return outcome === "copied" ? page.evaluate(() => navigator.clipboard.readText()) : "";
}
