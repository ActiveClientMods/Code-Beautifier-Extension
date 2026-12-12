/**
 * The switches of the search box: case, whole words and regular expressions.
 *
 * @packageDocumentation
 */
import { clickAction, SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";
import { searchOptionAction } from "../../../src/view/actions.ts";

/**
 * Checks that each switch changes what a search finds, and that changing the text clears the last search.
 *
 * @param sample - The open sample.
 */
export async function checkSwitches(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  const counterFor = async (text: string): Promise<string> => {
    await page.$eval(
      SELECTOR.searchInput,
      (input, value) => {
        (input as HTMLInputElement).value = value;
        input.dispatchEvent(new InputEvent("input"));
      },
      text,
    );
    await page.focus(SELECTOR.searchInput);
    await page.keyboard.press("Enter");
    return page.$eval(SELECTOR.searchCounter, (counter) => counter.textContent);
  };
  const total = (counter: string): number => Number(/of (\d+)/.exec(counter)?.[1] ?? 0);
  const anyCase = total(await counterFor("invoice"));
  await page.keyboard.type("x");
  const edited = await page.$eval(SELECTOR.searchCounter, (counter) => counter.textContent);
  check("changing the text clears the last search", edited === "", edited);
  await clickAction(page, searchOptionAction("caseSensitive"));
  const sameCase = total(await counterFor("invoice"));
  await clickAction(page, searchOptionAction("caseSensitive"));
  check("Match case finds fewer lines", sameCase > 0 && sameCase < anyCase, `${sameCase} of ${anyCase}`);
  const partOfWords = total(await counterFor("id"));
  await clickAction(page, searchOptionAction("wholeWord"));
  const wholeWords = total(await counterFor("id"));
  await clickAction(page, searchOptionAction("wholeWord"));
  check(
    "Match whole word finds fewer lines",
    wholeWords > 0 && wholeWords < partOfWords,
    `${wholeWords} of ${partOfWords}`,
  );
  await clickAction(page, searchOptionAction("regex"));
  const dates = await counterFor(String.raw`<cbc:\w+Date>`);
  const invalid = await counterFor("(cbc");
  await clickAction(page, searchOptionAction("regex"));
  check("a regular expression finds the four dates", dates === "1 of 4", dates);
  check("a broken regular expression says so", invalid === "Invalid pattern", invalid);
  await counterFor("");
}
