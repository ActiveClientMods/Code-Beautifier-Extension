import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { useLanguage } from "../../../../src/shared/i18n.ts";
import { JsonFile } from "../../../../src/formats/json/json-file.ts";
import { Formatter } from "../../../../src/formats/core/formatter.ts";
import type { OutlineNode } from "../../../../src/formats/core/outline-node.ts";
import { CLASS } from "../../../../src/view/classes.ts";
import { SourceView } from "../../../../src/view/components/source-view.ts";
import { createElement } from "../../../../src/view/dom.ts";
import { DomTokenSink } from "../../../../src/view/tree/dom-token-sink.ts";
import {
  appendMoreBadge,
  expandLongValue,
  shortenValue,
  shortenedValueOf,
} from "../../../../src/view/tree/long-values.ts";
import { TreeView } from "../../../../src/view/tree/tree-view.ts";

/** Values longer than 20 characters are shortened to their first 5. */
const LIMITS = { longValueLength: 20, longValuePreview: 5 };

/**
 * Opens a JSON file and draws it unfolded.
 *
 * @param text - The JSON.
 * @param hideLongValues - Whether long values start hidden.
 * @returns The tree.
 */
function drawJson(text: string, hideLongValues: boolean): TreeView<OutlineNode> {
  const file = new JsonFile(text, "test.json");
  const lineNumbers = new Formatter(file.syntax, "  ").lineNumbers(file.nodes);
  const tree = new TreeView(file.nodes, {
    syntax: file.syntax,
    longValues: LIMITS,
    hideLongValues,
    lineNumbers,
  });
  tree.showLevels(Infinity);
  return tree;
}

/**
 * Returns the text of the line that holds a key.
 *
 * @param tree - The tree.
 * @param key - The key, with its quotes.
 * @returns The line's text, or an empty string if there is none.
 */
function lineWith(tree: TreeView<OutlineNode>, key: string): string {
  const lines = Array.from(tree.element.querySelectorAll(`.${CLASS.line}`), (line) => line.textContent);
  return lines.find((text) => text.includes(key)) ?? "";
}

beforeAll(() => {
  useLanguage("en");
});

afterAll(() => {
  useLanguage("auto");
});

describe("shortening a value", () => {
  test("keeps short values whole", () => {
    expect(shortenValue("a".repeat(20), LIMITS)).toBeNull();
    expect(shortenValue("a".repeat(20), LIMITS, true)).toBeNull();
  });

  test("shows the start of a long value, or nothing of it while long values are hidden", () => {
    const text = "abcdefghijklmnopqrstuvwxyz";
    expect(shortenValue(text, LIMITS)).toEqual({ shown: "abcde", hidden: "fghijklmnopqrstuvwxyz" });
    expect(shortenValue(text, LIMITS, true)).toEqual({ shown: "", hidden: text });
  });

  test("never cuts a character made of two code units in half", () => {
    const text = `abcd😀${"x".repeat(30)}`;
    const shortened = shortenValue(text, LIMITS);
    expect(shortened?.shown).toBe("abcd");
    expect(`${shortened?.shown ?? ""}${shortened?.hidden ?? ""}`).toBe(text);
  });
});

describe("the badge of a long value", () => {
  test("tells how much is left after the start", () => {
    const parent = createElement("div");
    const badge = appendMoreBadge(parent, { shown: "abcde", hidden: "x".repeat(3980) }, CLASS.value);
    expect(badge.textContent).toBe("… 3,980 more characters");
    expect(badge.title).toBe("Show the remaining 3,980 characters");
    expect(shortenedValueOf(badge)).toEqual({ shown: "abcde", hidden: "x".repeat(3980) });
  });

  test("tells how much is hidden when nothing is shown, in characters, kilobytes or megabytes", () => {
    const parent = createElement("div");
    const label = (count: number): string =>
      appendMoreBadge(parent, { shown: "", hidden: "x".repeat(count) }, undefined).textContent;
    expect(label(1)).toBe("… 1 character hidden");
    expect(label(52_400)).toBe("… 52 KB hidden");
    expect(label(1_430_000)).toBe("… 1.4 MB hidden");
    expect(parent.querySelector(`.${CLASS.more}`)?.getAttribute("title")).toBe("Show the hidden character");
  });

  test("shows the rest in its place when expanded, with the classes of the value", () => {
    const parent = createElement("div");
    parent.append("abcde");
    const badge = appendMoreBadge(parent, { shown: "abcde", hidden: "fghij" }, CLASS.value);
    expandLongValue(badge);
    expect(badge.parentElement).toBeNull();
    expect(parent.textContent).toBe("abcdefghij");
    expect(parent.lastElementChild?.classList.contains(CLASS.value)).toBe(true);
  });

  test("leaves elements alone that are not badges", () => {
    const parent = createElement("div");
    const other = parent.appendChild(createElement("span", undefined, "other"));
    expandLongValue(other);
    expect(other.parentElement).toBe(parent);
    expect(shortenedValueOf(other)).toBeUndefined();
  });
});

describe("drawing long values into a line", () => {
  test("shortens values and texts only, and says so each time", () => {
    let shortened = 0;
    const line = createElement("div");
    const sink = new DomTokenSink(line, {
      longValues: LIMITS,
      onShorten: () => {
        shortened++;
      },
    });
    sink.token("key", `"${"k".repeat(30)}"`);
    sink.token("comment", "c".repeat(30));
    sink.token("value", "v".repeat(30));
    sink.token("text", "t".repeat(30));
    expect(shortened).toBe(2);
    expect(line.querySelectorAll(`.${CLASS.more}`)).toHaveLength(2);
  });

  test("draws a hidden multi-line text as its badge alone, without sub-lines", () => {
    const text = Array.from({ length: 10 }, () => "QUJD".repeat(19)).join("\n");
    const preview = createElement("div");
    new DomTokenSink(preview, { longValues: LIMITS }).token("text", text);
    const hidden = createElement("div");
    new DomTokenSink(hidden, { longValues: LIMITS, hideLongValues: true }).token("text", text);
    expect(preview.textContent.startsWith("QUJDQ")).toBe(true);
    expect(hidden.querySelectorAll(`.${CLASS.subLine}`)).toHaveLength(0);
    expect(hidden.children).toHaveLength(1);
    expect(hidden.textContent).toBe("… 769 characters hidden");
  });
});

describe("hiding long values in the tree", () => {
  const json = `{"pdf": "${"JVBERi0x".repeat(10)}", "name": "short"}`;

  test("draws long values with their start, or only their badge", () => {
    expect(lineWith(drawJson(json, false), '"pdf"')).toBe(`"pdf": "JVBE… 77 more characters,`);
    expect(lineWith(drawJson(json, true), '"pdf"')).toBe(`"pdf": … 82 characters hidden,`);
  });

  test("switches lines that are drawn already, and leaves the other lines alone", () => {
    const tree = drawJson(json, false);
    const nameLine = Array.from(tree.element.querySelectorAll(`.${CLASS.line}`)).find((line) =>
      line.textContent.includes('"name"'),
    );
    const nameToken = nameLine?.firstElementChild;
    tree.setHideLongValues(true);
    expect(lineWith(tree, '"pdf"')).toBe(`"pdf": … 82 characters hidden,`);
    tree.setHideLongValues(false);
    expect(lineWith(tree, '"pdf"')).toBe(`"pdf": "JVBE… 77 more characters,`);
    expect(nameLine?.firstElementChild).toBe(nameToken);
  });

  test("keeps the line numbers when it switches", () => {
    const tree = drawJson(json, false);
    const numbers = (): string[] =>
      Array.from(tree.element.querySelectorAll<HTMLElement>("[data-line]"), (line) => line.dataset["line"] ?? "");
    const before = numbers();
    tree.setHideLongValues(true);
    expect(numbers()).toEqual(before);
  });

  test("collapses a value that was expanded again when it switches", () => {
    const tree = drawJson(json, false);
    const badge = tree.element.querySelector(`.${CLASS.more}`);
    if (badge) expandLongValue(badge);
    expect(tree.element.querySelector(`.${CLASS.more}`)).toBeNull();
    tree.setHideLongValues(true);
    expect(tree.element.querySelectorAll(`.${CLASS.more}`)).toHaveLength(1);
  });
});

describe("hiding long lines in Source view", () => {
  const long = "x".repeat(25_000);
  const file = new JsonFile(`{\n  "pdf": "${long}"\n}\n`, "test.json");
  const settings = { longValueLength: 2000, hideLongValues: true };

  test("shows long lines as a badge with their size while long values are hidden", () => {
    const view = new SourceView(file, settings);
    view.setVisible(true);
    expect(view.element.textContent).toBe(`{\n… 25 KB hidden\n}\n`);
  });

  test("shows the whole file once long values are shown, and hides them again", () => {
    const view = new SourceView(file, settings);
    view.setVisible(true);
    view.setHideLongLines(false);
    expect(view.element.textContent).toBe(file.sourceText);
    view.setHideLongLines(true);
    expect(view.element.querySelectorAll(`.${CLASS.more}`)).toHaveLength(1);
  });

  test("shows a long line when its badge is clicked", () => {
    const view = new SourceView(file, settings);
    view.setVisible(true);
    view.element.querySelector<HTMLElement>(`.${CLASS.more}`)?.click();
    expect(view.element.textContent).toBe(file.sourceText);
  });

  test("writes nothing before it is shown for the first time", () => {
    const view = new SourceView(file, settings);
    view.setHideLongLines(false);
    expect(view.element.textContent).toBe("");
  });
});
