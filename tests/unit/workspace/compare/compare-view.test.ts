import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { CompareLayout } from "../../../../src/diff/rows.ts";
import { useLanguage } from "../../../../src/shared/i18n.ts";
import { JSON_LANGUAGE } from "../../../../src/formats/json/json-file.ts";
import { DEFAULT_SETTINGS, type Settings } from "../../../../src/settings/settings.ts";
import { CLASS } from "../../../../src/view/classes.ts";
import { type ComparisonChange, CompareView } from "../../../../src/workspace/compare/compare-view.ts";
import type { CompareText } from "../../../../src/workspace/state/workspace.ts";
import { ACTION, type Action, actionSelector } from "../../../../src/view/actions.ts";

/** The views a test opened, closed after it. */
const opened: CompareView[] = [];

/** What the views told about changes, in order. */
const changes: ComparisonChange[] = [];

/** How a test view starts. */
interface Start {
  /** The layout, side by side unless given. */
  readonly layout?: CompareLayout;
  /** The text compared, the formatted one unless given. */
  readonly text?: CompareText;
  /** Settings that differ from the defaults. */
  readonly settings?: Partial<Settings>;
}

/**
 * Compares two JSON files in a view on the test page.
 *
 * @param left - The text of the first file.
 * @param right - The text of the second file.
 * @param start - The layout, the text and the settings, if not the defaults.
 * @returns The view, in front.
 */
function compare(
  left: string,
  right: string,
  { layout = "split", text = "formatted", settings = {} }: Start = {},
): CompareView {
  const all = { ...DEFAULT_SETTINGS, ...settings };
  const view = new CompareView({
    left: { file: JSON_LANGUAGE.read(left, "old.json", all), label: "old.json" },
    right: { file: JSON_LANGUAGE.read(right, "new.json", all), label: "new.json" },
    layout,
    text,
    settings: all,
    onChange: (change) => {
      changes.push(change);
    },
  });
  document.body.appendChild(view.element);
  opened.push(view);
  return view;
}

/**
 * Writes the text of a cell short, with `[...]` around changed words, also in its indentation.
 *
 * @param parent - The cell, or its indentation.
 * @returns The text.
 */
function cellText(parent: ParentNode): string {
  return [...parent.childNodes]
    .map((node) => {
      if (!(node instanceof Element)) return node.textContent ?? "";
      if (node.classList.contains(CLASS.diffWord)) return `[${node.textContent}]`;
      return node.classList.contains(CLASS.diffIndent) ? cellText(node) : node.textContent;
    })
    .join("");
}

/**
 * Writes the rows of a view short: the numbers and texts of their cells, `|` between cells,
 * `[...]` around changed words, `_` for an empty place and `…` for a row of hidden lines.
 *
 * @param view - The view.
 * @returns A line for each row.
 */
function rowsOf(view: CompareView): string[] {
  return [...view.element.querySelectorAll(`.${CLASS.diffRow}`)].map((row) => {
    if (row.classList.contains(CLASS.diffSkipped)) return `… ${row.textContent}`;
    return [...row.children].map((cell) => (cell.classList.contains(CLASS.diffEmpty) ? "_" : cellText(cell))).join("|");
  });
}

/**
 * Returns how the text cells of a row are indented.
 *
 * @param view - The view.
 * @param index - The row, counted from 0.
 * @returns For each text cell its indentation and how far its wrapped parts go in.
 */
function indentsOf(view: CompareView, index: number): { indent: string | null; hang: string }[] {
  const row = view.element.querySelectorAll(`.${CLASS.diffRow}`)[index];
  return [...(row?.querySelectorAll<HTMLElement>(`.${CLASS.diffText}`) ?? [])].map((cell) => ({
    indent: cell.querySelector(`.${CLASS.diffIndent}`)?.textContent ?? null,
    hang: cell.style.getPropertyValue("--hang"),
  }));
}

/**
 * Returns a button of a view.
 *
 * @param view - The view.
 * @param action - What the button does.
 * @returns The button.
 * @throws When the view has no such button.
 */
function buttonOf(view: CompareView, action: Action): HTMLButtonElement {
  const button = view.element.querySelector(actionSelector(action));
  if (!(button instanceof HTMLButtonElement)) throw new Error(`No button ${action}`);
  return button;
}

/**
 * Returns the text of a part of a view.
 *
 * @param view - The view.
 * @param className - The part's class.
 * @returns Its text, or null if it is hidden or missing.
 */
function textOf(view: CompareView, className: string): string | null {
  const element = view.element.querySelector<HTMLElement>(`.${className}`);
  return element && !element.hidden ? element.textContent : null;
}

/**
 * Presses F7 on the page.
 *
 * @param shift - Whether Shift is held.
 * @returns Whether a view handled it.
 */
function pressF7(shift = false): boolean {
  const event = new KeyboardEvent("keydown", { key: "F7", shiftKey: shift, bubbles: true, cancelable: true });
  document.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Makes a JSON object with numbered keys, one per line once formatted.
 *
 * @param count - How many keys.
 * @param change - Gives the value of a key, by its number.
 * @returns The JSON text.
 */
function numbered(count: number, change: (index: number) => number = (index) => index): string {
  return JSON.stringify(
    Object.fromEntries(Array.from({ length: count }, (_, index) => [`k${String(index)}`, change(index)])),
  );
}

beforeAll(() => {
  useLanguage("en");
});

afterEach(() => {
  for (const view of opened.splice(0)) view.dispose();
  changes.splice(0);
  document.body.replaceChildren();
});

afterAll(() => {
  useLanguage("auto");
});

describe("CompareView", () => {
  test("shows the formatted lines side by side with their numbers and the changed words marked", () => {
    const view = compare('{"a": 1, "b": 2}', '{"a": 1, "b": 3}');
    expect(rowsOf(view)).toEqual(["1|{|1|{", '2|  "a": 1,|2|  "a": 1,', '3|  "b": [2]|3|  "b": [3]', "4|}|4|}"]);
    const [left, right] =
      [...view.element.querySelectorAll(`.${CLASS.diffRow}`)][2]?.querySelectorAll(`.${CLASS.diffText}`) ?? [];
    expect(left?.classList.contains(CLASS.diffRemoved)).toBe(true);
    expect(right?.classList.contains(CLASS.diffAdded)).toBe(true);
    expect(left?.querySelector(`.${CLASS.key}`)?.textContent).toBe('"b"');
  });

  test("counts the changed lines and the changes", () => {
    const view = compare('{"a": 1, "b": 2}', '{"a": 1, "b": 3, "c": 4}');
    expect(textOf(view, CLASS.changeCounts)).toBe("+2 −1");
    expect(textOf(view, CLASS.changePosition)).toBe("1 change");
    expect(textOf(view, CLASS.compareNote)).toBeNull();
  });

  test("leaves an empty place beside lines that have none in the other file", () => {
    const view = compare('["a"]', '["a", "b", "c"]');
    expect(rowsOf(view)).toEqual(["1|[|1|[", '2|  "a"|2|  "a"[,]', '|_|3|  "b",', '|_|4|  "c"', "3|]|5|]"]);
  });

  test("lists removed lines before added ones inline, and keeps the choice", () => {
    const view = compare('{"a": 1, "b": 2}', '{"a": 1, "b": 3}');
    buttonOf(view, ACTION.compareInline).click();
    expect(rowsOf(view)).toEqual(["1|1||{", '2|2||  "a": 1,', '3||−|  "b": [2]', '|3|+|  "b": [3]', "4|4||}"]);
    expect(buttonOf(view, ACTION.compareInline).getAttribute("aria-pressed")).toBe("true");
    expect(buttonOf(view, ACTION.compareSideBySide).getAttribute("aria-pressed")).toBe("false");
    expect(changes).toEqual([{ layout: "inline" }]);
  });

  test("compares the source text, and keeps the choice", () => {
    const view = compare('{"a": 1,\n"b": 2}', '{"a": 1,\n"b": 3}');
    buttonOf(view, ACTION.compareSource).click();
    expect(rowsOf(view)).toEqual(['1|{"a": 1,|1|{"a": 1,', '2|"b": [2]}|2|"b": [3]}']);
    expect(changes).toEqual([{ text: "source" }]);
  });

  test("says when the files are identical and has no change to go to", () => {
    const view = compare('{"a": 1}', '{"a": 1}');
    expect(textOf(view, CLASS.compareNote)).toBe("The files are identical.");
    expect(textOf(view, CLASS.changePosition)).toBe("No changes");
    expect(buttonOf(view, ACTION.nextChange).disabled).toBe(true);
    expect(pressF7()).toBe(true);
    expect(textOf(view, CLASS.changePosition)).toBe("No changes");
  });

  test("says when only the layout of the files differs, which Source shows", () => {
    const view = compare('{"a":1}', '{\n  "a": 1\n}');
    expect(textOf(view, CLASS.compareNote)).toBe(
      "The files have the same content. Only their layout differs. Switch to Source to see it.",
    );
    buttonOf(view, ACTION.compareSource).click();
    expect(textOf(view, CLASS.compareNote)).toBeNull();
    expect(textOf(view, CLASS.changePosition)).toBe("1 change");
  });

  test("says when the source text differs only in its line endings", () => {
    const view = compare('{"a": 1,\r\n"b": 2}', '{"a": 1,\n"b": 2}', { text: "source" });
    expect(textOf(view, CLASS.compareNote)).toBe("The files differ only in their line endings.");
  });

  test("says when the files differ too much to compare line by line", () => {
    const view = compare(
      numbered(1100),
      numbered(1100, (index) => index + 5000),
    );
    expect(textOf(view, CLASS.compareNote)).toContain("differ too much");
  });

  test("hides unchanged lines far from a change and shows them on request", () => {
    const view = compare(
      numbered(20),
      numbered(20, (index) => (index === 10 ? 99 : index)),
    );
    expect(rowsOf(view)).toHaveLength(9);
    expect(rowsOf(view)[0]).toBe("… Show 8 unchanged lines");
    expect(rowsOf(view).at(-1)).toBe("… Show 7 unchanged lines");
    buttonOf(view, ACTION.showUnchanged).click();
    expect(rowsOf(view)).toHaveLength(16);
    expect(rowsOf(view)[0]).toBe("1|{|1|{");
  });

  test("goes from change to change with F7 and Shift+F7, round and round", () => {
    const view = compare(
      numbered(30),
      numbered(30, (index) => (index === 3 || index === 20 ? -index : index)),
    );
    expect(textOf(view, CLASS.changePosition)).toBe("2 changes");
    const current = (): string | undefined =>
      view.element.querySelector(`.${CLASS.currentChange}`)?.querySelector(`.${CLASS.diffNumber}`)?.textContent ??
      undefined;
    expect(pressF7()).toBe(true);
    expect(textOf(view, CLASS.changePosition)).toBe("Change 1 of 2");
    expect(current()).toBe("5");
    pressF7();
    expect(textOf(view, CLASS.changePosition)).toBe("Change 2 of 2");
    expect(current()).toBe("22");
    pressF7();
    expect(current()).toBe("5");
    pressF7(true);
    expect(current()).toBe("22");
    buttonOf(view, ACTION.previousChange).click();
    expect(textOf(view, CLASS.changePosition)).toBe("Change 1 of 2");
  });

  test("starts from the last change when going back first", () => {
    const view = compare(
      numbered(30),
      numbered(30, (index) => (index === 3 || index === 20 ? -index : index)),
    );
    pressF7(true);
    expect(textOf(view, CLASS.changePosition)).toBe("Change 2 of 2");
  });

  test("keeps the change gone to when the layout changes", () => {
    const view = compare(
      numbered(30),
      numbered(30, (index) => (index === 3 || index === 20 ? -index : index)),
    );
    pressF7();
    pressF7();
    buttonOf(view, ACTION.compareInline).click();
    expect(textOf(view, CLASS.changePosition)).toBe("Change 2 of 2");
    expect(view.element.querySelector(`.${CLASS.currentChange}`)?.textContent).toBe('22−  "k20": 20,');
  });

  test("leaves the swapping of the files to its owner", () => {
    const view = compare("[1]", "[2]");
    buttonOf(view, ACTION.swapSides).click();
    expect(changes).toEqual([{ swap: true }]);
  });

  test("only handles F7 while in front, and not at all once closed", () => {
    const view = compare("[1]", "[2]");
    view.deactivate();
    expect(view.element.hidden).toBe(true);
    expect(pressF7()).toBe(false);
    view.activate();
    expect(pressF7()).toBe(true);
    view.dispose();
    expect(pressF7()).toBe(false);
    expect(view.element.isConnected).toBe(false);
  });

  test("shortens long values behind a badge that shows the rest", () => {
    const long = "x".repeat(40);
    const view = compare(`["${long}"]`, `["${long}y"]`, { settings: { longValueLength: 20, longValuePreview: 5 } });
    const badges = view.element.querySelectorAll<HTMLButtonElement>(`.${CLASS.more}`);
    expect(badges).toHaveLength(2);
    expect(rowsOf(view)[1]).not.toContain(long);
    badges[0]?.click();
    expect(view.element.querySelectorAll(`.${CLASS.more}`)).toHaveLength(1);
    expect(rowsOf(view)[1]?.replaceAll(/[[\]]/g, "")).toContain(`"${long}"|`);
  });

  test("shows the names of both files above their lines", () => {
    const view = compare("[1]", "[2]");
    expect(textOf(view, CLASS.compareHead)).toBe("−old.json+new.json");
    expect(textOf(view, CLASS.fileName)).toBe("old.json ↔ new.json");
  });

  test("keeps the indentation apart, so a wrapped line goes on under its text", () => {
    const view = compare('{"a": 1}', '{"a": 2}');
    expect(indentsOf(view, 0)).toEqual([
      { indent: null, hang: "" },
      { indent: null, hang: "" },
    ]);
    expect(indentsOf(view, 1)).toEqual([
      { indent: "  ", hang: "2ch" },
      { indent: "  ", hang: "2ch" },
    ]);
    expect(rowsOf(view)[1]).toBe('2|  "a": [1]|2|  "a": [2]');
  });

  test("counts a tab in the indentation to the next tab stop", () => {
    const view = compare('{\n\t  "a": 1\n}', '{\n\t  "a": 2\n}', { text: "source" });
    expect(indentsOf(view, 1)).toEqual([
      { indent: "\t  ", hang: "6ch" },
      { indent: "\t  ", hang: "6ch" },
    ]);
  });

  test("marks an indentation that changed", () => {
    const view = compare('{\n  "a": 1\n}', '{\n    "a": 1\n}', { text: "source" });
    expect(rowsOf(view)[1]).toBe('2|[  ]"a": 1|2|[    ]"a": 1');
    expect(indentsOf(view, 1).map(({ hang }) => hang)).toEqual(["2ch", "4ch"]);
  });

  test("lets the wrapped part of a deep line go in no further than 40 columns", () => {
    const deep = " ".repeat(60);
    const view = compare(`{\n${deep}"a": 1\n}`, `{\n${deep}"a": 2\n}`, { text: "source" });
    expect(indentsOf(view, 1)).toEqual([
      { indent: deep, hang: "40ch" },
      { indent: deep, hang: "40ch" },
    ]);
  });
});
