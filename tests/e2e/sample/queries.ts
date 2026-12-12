/**
 * Queries in the search box: XPath for XML and JSONPath for JSON and YAML.
 *
 * @packageDocumentation
 */
import { SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";

/** Queries tried on a file: one that selects several entries, and one with a filter that selects one. */
export interface Query {
  /** A query that selects several entries. */
  readonly several: string;
  /** How many entries it selects. */
  readonly count: number;
  /** Text on the line of the first entry the first query selects. */
  readonly name: string;
  /** A query with a filter that selects one entry. */
  readonly one: string;
  /** Text on the line of the entry the second query selects. */
  readonly oneText: string;
}

/** The files the queries are tried on. */
export const QUERIES: Partial<Record<string, Query>> = {
  "einvoice-ubl-simple.xml": {
    several: "//cac:InvoiceLine",
    count: 2,
    name: "cac:InvoiceLine",
    one: "//cac:InvoiceLine[cbc:ID='2']/cbc:ID",
    oneText: "cbc:ID>2<",
  },
  "api-response.json": {
    several: "$..status",
    count: 3,
    name: '"status"',
    one: "$[?(@.id == 1002)].status",
    oneText: '"shipped"',
  },
  "kubernetes-app.yaml": {
    several: "$..containers[*]",
    count: 2,
    name: "web",
    one: "$..containers[?(@.name == 'proxy')]",
    oneText: "proxy",
  },
};

/**
 * Checks that a query that selects several entries counts them and Enter steps through them, and
 * that a query with a filter selects its one entry.
 *
 * @param sample - The open sample.
 * @param queries - The queries tried on the file.
 */
export async function checkQueries(sample: OpenedSample, queries: Query): Promise<void> {
  const { page, check } = sample;
  await page.click(SELECTOR.searchInput);
  await page.$eval(
    SELECTOR.searchInput,
    (input, value) => {
      (input as HTMLInputElement).value = value;
      input.dispatchEvent(new InputEvent("input"));
    },
    queries.several,
  );
  const state = (): Promise<{ counter: string; selected: string; hits: number }> =>
    page.evaluate(
      (s) => ({
        counter: document.querySelector(s.searchCounter)?.textContent ?? "",
        selected: document.querySelector(`${s.selected} > ${s.openingLine}`)?.textContent ?? "",
        hits: CSS.highlights.get("xb-hit")?.size ?? 0,
      }),
      SELECTOR,
    );
  const typed = await state();
  check("a typed query waits for Enter", typed.counter === "", typed.counter);
  await page.keyboard.press("Enter");
  const first = await state();
  check("Enter goes to the first entry a query finds", first.counter === `1 of ${queries.count}`, first.counter);
  check("the first entry a query finds is selected", first.selected.includes(queries.name), first.selected);
  check("the entries a query finds are highlighted", first.hits === queries.count, `${first.hits} highlights`);
  await page.keyboard.press("Enter");
  const second = await state();
  check("Enter steps to the next entry a query finds", second.counter === `2 of ${queries.count}`, second.counter);
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type(queries.one);
  await page.keyboard.press("Enter");
  const one = await state();
  check("a query with a filter finds its entry", one.counter === "Found", one.counter);
  check("a query with a filter selects its entry", one.selected.includes(queries.oneText), one.selected);
  await page.keyboard.press("Escape");
  const cleared = await state();
  check(
    "Escape in the search box clears the search and keeps the selection",
    cleared.counter === "" && cleared.selected.includes(queries.oneText),
    `${cleared.counter} · ${cleared.selected}`,
  );
}
