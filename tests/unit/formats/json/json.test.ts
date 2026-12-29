import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { findMatches } from "../../../../src/formats/core/find.ts";
import { Formatter } from "../../../../src/formats/core/formatter.ts";
import type { OutlineNode } from "../../../../src/formats/core/outline-node.ts";
import { DEFAULT_SEARCH_OPTIONS, TextQuery } from "../../../../src/formats/core/query.ts";
import { JsonFile } from "../../../../src/formats/json/json-file.ts";

/**
 * Opens JSON text the way the extension does.
 *
 * @param text - The JSON.
 * @returns The file.
 */
function open(text: string): JsonFile {
  return new JsonFile(text, "test.json");
}

/**
 * Returns what Copy gives for JSON text.
 *
 * @param text - The JSON.
 * @param copyIndent - The indentation per level of Copy.
 * @returns The formatted text.
 */
function format(text: string, copyIndent = "  "): string {
  const file = open(text);
  return new Formatter(file.syntax, copyIndent).formatAll(file.nodes);
}

/**
 * Returns every entry of an outline, in document order.
 *
 * @param nodes - The top-level nodes.
 * @returns The entries.
 */
function entriesOf(nodes: readonly OutlineNode[]): OutlineNode[] {
  return nodes.flatMap((node) => [node, ...entriesOf(node.children)]);
}

const SAMPLES = ["package-manifest.json", "api-response.json", "json-features.json"].map((name) =>
  readFileSync(`samples/${name}`, "utf8"),
);

describe("JSON Copy", () => {
  test.each(SAMPLES.map((text, index) => [index, text]))("sample %i reads back the same", (_, text) => {
    expect(JSON.parse(format(text))).toEqual(JSON.parse(text));
  });

  test("reads back the same with a wider indentation", () => {
    for (const text of SAMPLES) expect(JSON.parse(format(text, "    "))).toEqual(JSON.parse(text));
  });

  test("puts every value on a line of its own, with empty objects and arrays on one", () => {
    expect(format('{"a": [1, {"b": null}], "c": {}, "d": []}')).toBe(
      ["{", '  "a": [', "    1,", "    {", '      "b": null', "    }", "  ],", '  "c": {},', '  "d": []', "}", ""].join(
        "\n",
      ),
    );
  });

  test("keeps numbers and strings as written", () => {
    const text = '[1.50, 1e3, -0, 9007199254740993, "caf\\u00e9"]';
    expect(format(text)).toBe('[\n  1.50,\n  1e3,\n  -0,\n  9007199254740993,\n  "caf\\u00e9"\n]\n');
  });

  test("reads a string of any length, such as a large attachment", () => {
    const file = open(JSON.stringify({ data: "x".repeat(12_000_000) }));
    expect(file.error).toBeNull();
    expect(file.stats.entries).toBe(2);
  });

  test("shows a value alone at the top on one line", () => {
    expect(format(' "just text" ')).toBe('"just text"\n');
  });

  test("line numbers match the lines of the copied text", () => {
    for (const text of SAMPLES) {
      const file = open(text);
      const formatter = new Formatter(file.syntax, "  ");
      const lines = formatter.formatAll(file.nodes).split("\n");
      const numbers = formatter.lineNumbers(file.nodes);
      expect(numbers.count).toBe(lines.length - 1);
      for (const [node, line] of numbers.start) {
        const [keyPiece] = node.pieces;
        if (typeof node.key === "string" && keyPiece && "text" in keyPiece)
          expect(lines[line - 1]).toContain(keyPiece.text);
      }
      for (const [, line] of numbers.closingLine) expect(lines[line - 1]?.trim()).toMatch(/^[\]}],?$/);
    }
  });
});

describe("JSON outline", () => {
  test("counts every value and how deep they nest", () => {
    const file = open('{"a": [1, 2], "b": {"c": true}}');
    expect(file.stats).toEqual({ entries: 6, depth: 3 });
  });

  test("is searched as it is shown", () => {
    const file = open('{"name": "web", "port": 80}');
    const keys = findMatches(file.nodes, new TextQuery('"port": 8', DEFAULT_SEARCH_OPTIONS), file.syntax).map(
      (match) => match.node.key,
    );
    expect(keys).toEqual(["port"]);
  });
});

describe("JSON paths", () => {
  test("every value's path leads back to it", () => {
    for (const text of SAMPLES) {
      const file = open(text);
      for (const entry of entriesOf(file.nodes)) {
        expect(file.syntax.paths.findAll(file.syntax.paths.pathOf(entry))).toContain(entry);
      }
    }
  });

  test("start inside the value at the top, also when it is an array", () => {
    const file = open(SAMPLES[1] ?? "");
    const { paths } = file.syntax;
    expect(paths.findAll("$")).toEqual(file.nodes);
    expect(paths.findAll("$[1].id")?.map((node) => node.value)).toEqual(["1002"]);
    expect(paths.findAll("$[?(@.status == 'open')].id")?.map((node) => node.value)).toEqual(["1001", "1003"]);
    expect(paths.findAll("$..items[?(@.price > 5)].sku")?.map((node) => node.value)).toEqual([
      '"MUG-STONE"',
      '"TEA-BLACK-250"',
    ]);
    expect(paths.findAll("$[?(@.customer.vip == true)].id")?.map((node) => node.value)).toEqual(["1001"]);
  });
});

describe("JSON errors", () => {
  test("are reported with their line and column", () => {
    const file = open(readFileSync("samples/broken-json-trailing-comma.json", "utf8"));
    expect(file.error?.position).toEqual({ line: 7, column: 3 });
    expect(file.error?.message).toBe('Unexpected "]" where a value should be');
  });

  test("keep everything read before them", () => {
    const file = open('{"a": 1, "b": [true, ');
    expect(entriesOf(file.nodes).map((node) => node.key)).toEqual([null, "a", "b", 0]);
    expect(file.error?.message).toBe("Unexpected end of the file where a value should be");
  });

  test("name strings that are not closed and text after the end", () => {
    expect(open('{"a": "x\n"}').error?.message).toContain("string is not closed");
    expect(open("{} {}").error?.message).toBe('Unexpected "{" after the end of the value');
    expect(open("{'a': 1}").error?.message).toBe(`Unexpected "'" where a key in double quotes should be`);
  });

  test("leave an empty file without error", () => {
    expect(open(" \n").error).toBeNull();
    expect(open(" \n").nodes).toEqual([]);
  });
});
