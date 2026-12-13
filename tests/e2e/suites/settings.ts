/**
 * The settings page and what files opened afterwards look like.
 *
 * @packageDocumentation
 */
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { CLASS } from "../../../src/view/classes.ts";
import {
  ACTION_SELECTOR,
  clickAction,
  copyToClipboard,
  countVisible,
  SELECTOR,
  waitForElement,
  waitForStored,
  waitUntil,
} from "../page.ts";
import { OUT_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { forgetStored, openPage, openSample, openWorkspace } from "./extension-pages.ts";
import { ACTION, actionSelector, CHOICE_ROW, choiceAction } from "../../../src/view/actions.ts";

/** What the settings change in a file's view, as the test reads it. */
interface FileLook {
  /** The colour scheme of the page, `light` or `dark`. */
  readonly scheme: string;
  /** The accent colour of the page, such as `violet`. */
  readonly accent: string;
  /** Whether long lines wrap. */
  readonly wraps: boolean;
  /** Whether the tags of the entries above stay pinned at the top. */
  readonly pinned: boolean;
  /** Whether long values are hidden. */
  readonly hides: boolean;
}

/**
 * Changes the settings on the settings page and checks that a file opened afterwards uses them,
 * and that the open page of tabs takes the new theme and accent colour at once. Then resets them.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
export async function testSettings(browser: Browser, report: Report): Promise<void> {
  const name = "settings page";
  console.log(name);
  const opened = await openPage(browser, "options.html", "the settings page");
  if (!opened) return;
  const { page: options, errors } = opened;
  const check = report.checksOf(name);
  const workspace = await openWorkspace(browser);

  await changeSettings(options, check);
  if (workspace) {
    const followed = await waitUntil(
      workspace.page,
      () =>
        getComputedStyle(document.documentElement).colorScheme === "dark" &&
        document.documentElement.dataset["accent"] === "green",
    );
    const shown = await looks(workspace.page);
    check(
      "the open page of tabs takes the chosen theme and accent colour",
      followed,
      `${shown.scheme} ${shown.accent}`,
    );
    errors.push(...workspace.errors);
    await forgetStored(workspace.page, ["workspace"]);
    await workspace.page.close();
  }
  await checkChangedFile(browser, errors, check);
  await clickAction(options, ACTION.resetSettings);
  check("a reset removes the stored settings", await waitForStored(options, "settings", undefined));
  await checkResetFile(browser, errors, check);
  await options.close();
  check("no script errors", errors.length === 0, errors.join(" | "));
}

/**
 * Changes every setting the test checks, and checks that the settings page saves them and takes
 * the theme, the accent colour and the language at once.
 *
 * @param options - The settings page.
 * @param check - Records the checks.
 */
async function changeSettings(options: Page, check: Check): Promise<void> {
  await waitForElement(options, SELECTOR.option);
  await clickAction(options, choiceAction(CHOICE_ROW.indent, "4-spaces"));
  await clickAction(options, choiceAction(CHOICE_ROW.openDepth, "1"));
  await options.$eval(actionSelector(ACTION.longValueLength), (input) => {
    (input as HTMLInputElement).value = "5000";
    input.dispatchEvent(new Event("change"));
  });
  await waitUntil(options, (selector) => document.querySelector(selector)?.textContent === "Saved", SELECTOR.savedNote);
  const saved = await options.$eval(SELECTOR.savedNote, (note) => note.textContent);
  check("a change is saved", saved === "Saved", saved);
  await options.screenshot({ path: path.join(OUT_DIR, "settings-page-light.png"), fullPage: true });
  await clickAction(options, choiceAction(CHOICE_ROW.theme, "dark"));
  await clickAction(options, choiceAction(CHOICE_ROW.wrapLines, "off"));
  await clickAction(options, choiceAction(CHOICE_ROW.hideLongValues, "on"));
  await clickAction(options, choiceAction(CHOICE_ROW.pinnedTags, "off"));
  const pageScheme = await options.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  check("the settings page takes the chosen theme at once", pageScheme === "dark", pageScheme);
  // A new element has no transition, so it shows the colour of the text in the accent at once
  const ink = (): Promise<string> =>
    options.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("span"));
      probe.style.color = "var(--accent-text)";
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
  const violet = await ink();
  await clickAction(options, choiceAction(CHOICE_ROW.accent, "green"));
  const green = await ink();
  check(
    "the settings page takes the chosen accent colour at once",
    (await options.evaluate(() => document.documentElement.dataset["accent"])) === "green" && green !== violet,
    `${violet} to ${green}`,
  );
  await options.screenshot({ path: path.join(OUT_DIR, "settings-page-dark.png"), fullPage: true });
  await options.select(actionSelector(ACTION.language), "de");
  const german = await options.evaluate(
    (field) => ({
      lang: document.documentElement.lang,
      heading: document.querySelector("h1")?.textContent ?? "",
      language: document.querySelector<HTMLSelectElement>(field)?.value ?? "",
    }),
    ACTION_SELECTOR.language,
  );
  check(
    "the settings page switches to the chosen language at once",
    german.lang === "de" && german.heading === "Einstellungen" && german.language === "de",
    JSON.stringify(german),
  );
  // Files opened next read the settings, so each change must be stored by then
  const stored = await waitForStored(options, "settings", {
    copyIndent: "    ",
    openDepth: 1,
    longValueLength: 5000,
    theme: "dark",
    accent: "green",
    wrapLines: false,
    hideLongValues: true,
    stickyHeaderLines: 0,
    language: "de",
  });
  check("every change is stored", stored);
}

/**
 * Opens a file and checks that it uses every setting that was changed.
 *
 * @param browser - The browser with the extension.
 * @param errors - Collects the script errors of the file's page.
 * @param check - Records the checks.
 */
async function checkChangedFile(browser: Browser, errors: string[], check: Check): Promise<void> {
  const changed = await openSample(browser, errors, "json-features.json");
  check(
    "a file opens unfolded to the chosen level",
    (await shown(changed, '"strings"')) && !(await shown(changed, '"plain"')),
  );
  check(
    "Copy uses the chosen indentation",
    (await copyToClipboard(changed)).split("\n")[1]?.startsWith('    "strings"') === true,
  );
  await clickAction(changed, ACTION.expandAll);
  check("values up to the chosen length are not shortened", (await countVisible(changed, SELECTOR.more)) === 0);
  const changedLooks = await looks(changed);
  check("a file takes the chosen theme", changedLooks.scheme === "dark", changedLooks.scheme);
  check("a file takes the chosen accent colour", changedLooks.accent === "green", changedLooks.accent);
  check("lines do not wrap with Wrap long lines off", !changedLooks.wraps);
  check("no tags are pinned with Pinned tags off", !changedLooks.pinned);
  check("long values start hidden with Hide long values on", changedLooks.hides);
  const changedSource = await changed.$eval(actionSelector(ACTION.viewSource), (button) => button.textContent);
  check("a file is shown in the chosen language", changedSource === "Quelltext", changedSource);
  await changed.close();
}

/**
 * Opens a file after the settings were reset and checks that it uses the defaults again.
 *
 * @param browser - The browser with the extension.
 * @param errors - Collects the script errors of the file's page.
 * @param check - Records the checks.
 */
async function checkResetFile(browser: Browser, errors: string[], check: Check): Promise<void> {
  const reset = await openSample(browser, errors, "json-features.json");
  check(
    "after a reset Copy indents by two spaces again",
    (await copyToClipboard(reset)).split("\n")[1]?.startsWith('  "strings"') === true,
  );
  await clickAction(reset, ACTION.expandAll);
  check("after a reset long values are shortened again", (await countVisible(reset, SELECTOR.more)) === 1);
  const resetLooks = await looks(reset);
  check("after a reset the theme follows the system", resetLooks.scheme === "light dark", resetLooks.scheme);
  check("after a reset the accent colour is violet", resetLooks.accent === "violet", resetLooks.accent);
  check("after a reset lines wrap and tags are pinned", resetLooks.wraps && resetLooks.pinned);
  check("after a reset long values show their start", !resetLooks.hides);
  const resetSource = await reset.$eval(actionSelector(ACTION.viewSource), (button) => button.textContent);
  check("after a reset a file is shown in the browser's language", resetSource === "Source", resetSource);
  await reset.close();
}

/**
 * Reads what the settings change in a file's view.
 *
 * @param page - The page of the file.
 * @returns The colour scheme, and whether lines wrap, tags are pinned and long values hidden.
 */
function looks(page: Page): Promise<FileLook> {
  return page.evaluate(
    (s, a, noWrap) => ({
      scheme: getComputedStyle(document.documentElement).colorScheme,
      accent: document.documentElement.dataset["accent"] ?? "",
      wraps: document.querySelector(s.view)?.classList.contains(noWrap) === false,
      pinned: document.querySelector(s.stickyHeaders) !== null,
      hides: document.querySelector(a.hideLongValues)?.getAttribute("aria-pressed") === "true",
    }),
    SELECTOR,
    ACTION_SELECTOR,
    CLASS.noWrap,
  );
}

/**
 * Returns whether a line with a text is shown, and not inside a folded entry.
 *
 * @param page - The page of the file.
 * @param text - The text.
 * @returns Whether such a line is shown.
 */
function shown(page: Page, text: string): Promise<boolean> {
  return page.evaluate(
    (s, text) =>
      Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} ${s.line}`)).some(
        (line) => line.offsetParent !== null && line.textContent.includes(text),
      ),
    SELECTOR,
    text,
  );
}
