/**
 * Searching a sample: finding and wrapping, the keys of the search box, tags and the wildcard hint.
 *
 * @packageDocumentation
 */
import { CLASS, HIGHLIGHT } from "../../../src/view/classes.ts";
import { ACTION_SELECTOR, afterFrames, clickAction, SELECTOR } from "../page.ts";
import { checkPrefixHint } from "./hover.ts";
import type { ExpectedContent, OpenedSample } from "./opened-sample.ts";
import { checkQueries, QUERIES } from "./queries.ts";
import { checkTerms, TERM_LOOKUPS } from "./terms.ts";
import { checkCopyPath } from "./search-paths.ts";
import { checkMarkPlacement, checkMarkStrip, checkQuickSteps, checkWrittenLines } from "./search-marks.ts";
import { checkSwitches } from "./search-switches.ts";
import { ACTION, actionSelector, searchOptionAction } from "../../../src/view/actions.ts";

/**
 * Runs every search check on a file that could be read.
 *
 * @param sample - The open sample.
 * @param expected - What an independent parse of the file found.
 */
export async function checkSearch(sample: OpenedSample, expected: ExpectedContent): Promise<void> {
  const { file, canEmulateMedia } = sample;
  await checkFindAndWrap(sample, expected.lastName);
  await checkMarkPlacement(sample);
  if (file === "large-catalog.xml") await checkWrittenLines(sample);
  if (file === "large-catalog.xml" && canEmulateMedia) {
    await checkQuickSteps(sample);
    await checkMarkStrip(sample);
  }
  await checkCopyPath(sample);
  if (file === "einvoice-ubl-simple.xml") {
    await checkSwitches(sample);
    await checkPrefixHint(sample);
  }
  const queries = QUERIES[file];
  if (queries) await checkQueries(sample, queries);
  const lookup = TERM_LOOKUPS[file];
  if (lookup) await checkTerms(sample, lookup);
  await checkSearchKeys(sample);
  if (file === "atom-feed.xml") await checkTagSearch(sample);
  if (file === "einvoice-xrechnung-ubl-large.xml") await checkWildcardHint(sample);
}

/**
 * Searches for the last element's name and wraps back to the last match, which is often folded away.
 *
 * @param sample - The open sample.
 * @param query - The name of the last element.
 */
async function checkFindAndWrap(sample: OpenedSample, query: string): Promise<void> {
  const { page, check, out } = sample;
  await page.click(SELECTOR.searchInput);
  await page.keyboard.type(query);
  await page.keyboard.press("Enter");
  await page.keyboard.down("Shift");
  await page.keyboard.press("Enter");
  await page.keyboard.up("Shift");
  const found = await page.evaluate(
    (s, currentHit) => {
      const line = document.querySelector<HTMLElement>(s.currentMatch);
      return {
        count: document.querySelector(s.searchCounter)?.textContent ?? "",
        visible: line !== null && line.offsetParent !== null,
        text: line?.textContent ?? "",
        highlighted: CSS.highlights.has(currentHit),
      };
    },
    SELECTOR,
    HIGHLIGHT.currentHit,
  );
  const [, at, total] = /^(\d+) of (\d+)$/.exec(found.count) ?? [];
  check("search finds matches", Number(total) >= 1, found.count);
  check("Shift+Enter wraps to the last match", at === total, found.count);
  check("the match is unfolded and visible", found.visible);
  check("the match line contains the query", found.text.toLowerCase().includes(query.toLowerCase()), found.text);
  check("the match is highlighted", found.highlighted);
  await page.screenshot({ path: out("search.png") });
}

/**
 * Checks that Ctrl+F focuses the search box, and that moving the caret in it does not scroll the page.
 *
 * @param sample - The open sample.
 */
async function checkSearchKeys(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.keyboard.down("Control");
  await page.keyboard.press("f");
  await page.keyboard.up("Control");
  const focused = await page.evaluate(
    (className) => document.activeElement?.classList.contains(className) === true,
    CLASS.searchInput,
  );
  check("Ctrl+F focuses the search box", focused);

  // Moving the caret in the search box must not scroll the page
  await page.keyboard.type("zqxj");
  await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: "instant" });
  });
  const scrolledTo = await page.evaluate(() => window.scrollY);
  for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"] as const) await page.keyboard.press(key);
  // A key that scrolls the page moves it by the next frame
  await afterFrames(page);
  const scrolledAfter = await page.evaluate(() => window.scrollY);
  check(
    "arrow keys in the search box leave the page where it is",
    scrolledAfter === scrolledTo,
    `${scrolledTo} became ${scrolledAfter}`,
  );
  await page.keyboard.press("Escape");
}

/**
 * Checks that a tag finds the elements, as the view shows them, and not escaped text that looks like it.
 *
 * @param sample - The open sample.
 */
async function checkTagSearch(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await page.click(SELECTOR.searchInput);
  await page.keyboard.type("<p>");
  await page.keyboard.press("Enter");
  const tagSearch = await page.evaluate(
    (s, currentHit) => ({
      count: document.querySelector(s.searchCounter)?.textContent ?? "",
      line: document.querySelector(s.currentMatch)?.textContent ?? "",
      hits: CSS.highlights.get(currentHit)?.size ?? 0,
    }),
    SELECTOR,
    HIGHLIGHT.currentHit,
  );
  check("searching <p> finds the two p elements", tagSearch.count === "1 of 2", tagSearch.count);
  check("the tag is highlighted on its line", tagSearch.line.startsWith("<p>") && tagSearch.hits === 1, tagSearch.line);
  await page.keyboard.press("Escape");
}

/**
 * Checks that a star meant as "any text" finds nothing, and that the hint offers the search that does.
 *
 * @param sample - The open sample.
 */
async function checkWildcardHint(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await page.click(SELECTOR.searchInput);
  await page.keyboard.type("Stundennachweis*2026");
  await page.keyboard.press("Enter");
  const hint = await page.evaluate(
    (s, a) => ({
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      shown: document.querySelector<HTMLElement>(s.searchHint)?.hidden === false,
      suggestion: document.querySelector(a.useWildcard)?.textContent ?? "",
      count: document.querySelector(s.searchHintCount)?.textContent ?? "",
    }),
    SELECTOR,
    ACTION_SELECTOR,
  );
  check("a star that finds nothing shows a hint", hint.counter === "No matches" && hint.shown, JSON.stringify(hint));
  check("the hint reads the star as any text", hint.suggestion === "Stundennachweis.*2026", hint.suggestion);
  await clickAction(page, ACTION.useWildcard);
  const used = await page.evaluate(
    (s, regexSwitch) => ({
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      input: document.querySelector<HTMLInputElement>(s.searchInput)?.value,
      regex: document.querySelector(regexSwitch)?.getAttribute("aria-pressed"),
      hidden: document.querySelector<HTMLElement>(s.searchHint)?.hidden === true,
    }),
    SELECTOR,
    actionSelector(searchOptionAction("regex")),
  );
  check(
    "a click on the hint searches with .* on",
    used.input === hint.suggestion && used.regex === "true" && used.hidden,
    JSON.stringify(used),
  );
  check("it finds as many as the hint said", `1 of ${hint.count}` === `${used.counter} matches`, used.counter);
  await clickAction(page, searchOptionAction("regex"));
  await page.keyboard.press("Escape");
}
