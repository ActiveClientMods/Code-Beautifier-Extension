import { describe, expect, test } from "bun:test";
import { JsonFile } from "../../../../src/formats/json/json-file.ts";
import type { OutlineNode } from "../../../../src/formats/core/outline-node.ts";
import { LayoutPolicy } from "../../../../src/formats/xml/layout.ts";
import { XmlSyntax } from "../../../../src/formats/xml/xml-syntax.ts";
import { YamlFile } from "../../../../src/formats/yaml/yaml-file.ts";
import { parseXml, withSpace } from "../../support/xml.ts";

/**
 * Returns what Copy text gives for the entry a path finds.
 *
 * @param file - The opened file.
 * @param path - The entry's path.
 * @returns The text, null if the entry has none, or undefined if the path finds nothing.
 */
function textAt(file: JsonFile | YamlFile, path: string): string | null | undefined {
  const node = file.syntax.paths.findAll(path)?.[0];
  return node && file.syntax.textOf(node);
}

describe("Copy text in XML", () => {
  const root = parseXml(
    [
      "<a>",
      "<name> Crime &amp; Punishment </name>",
      "<p>Hello <b>world</b></p>",
      "<pre>Hello <b>world</b></pre>",
      "<list><item>1</item></list>",
      "<code>  kept  </code>",
      "</a>",
    ].join(""),
  );
  const syntax = new XmlSyntax(
    new LayoutPolicy({ inlineTextMaxLength: 80, openingTagMaxLength: 100 }),
    new Set([root]),
  );
  const element = (name: string): Element => root.getElementsByTagName(name)[0] ?? root;

  test("gives the text with references resolved and without the space around it", () => {
    expect(syntax.textOf(element("name"))).toBe("Crime & Punishment");
  });

  test("gives nothing for elements with others inside", () => {
    expect([syntax.textOf(element("list")), syntax.textOf(element("p"))]).toEqual([null, null]);
  });

  test("keeps the space where xml:space keeps it, and there gives the text of elements inside", () => {
    expect(syntax.textOf(withSpace(element("code"), "preserve"))).toBe("  kept  ");
    expect(syntax.textOf(withSpace(element("pre"), "preserve"))).toBe("Hello world");
  });
});

describe("Copy text in JSON", () => {
  const file = new JsonFile(
    String.raw`{"s": "a\"b\\c\nd é", "n": 1.50, "t": true, "z": null, "o": {"x": 1}, "e": []}`,
    "test.json",
  );

  test("gives strings without quotes and escapes", () => {
    expect(textAt(file, "$.s")).toBe('a"b\\c\nd é');
  });

  test("gives numbers, booleans and null as written", () => {
    expect([textAt(file, "$.n"), textAt(file, "$.t"), textAt(file, "$.z")]).toEqual(["1.50", "true", "null"]);
  });

  test("gives nothing for objects and arrays", () => {
    expect([textAt(file, "$.o"), textAt(file, "$.e")]).toEqual([null, null]);
  });
});

describe("Copy text in YAML", () => {
  const file = new YamlFile(
    [
      "plain: 1.50",
      'quoted: "tab\\there"',
      "single: 'it''s'",
      "block: |",
      "  line 1",
      "  line 2",
      "folded: >-",
      "  one",
      "  two",
      "base: &b hello",
      "alias: *b",
      "steps:",
      "  - name: web",
      "    image: nginx",
      "  - uses: actions/checkout@v4",
      "map:",
      "  x: 1",
    ].join("\n"),
    "test.yaml",
    { copyIndent: "  " },
  );

  test("gives scalars without quotes and escapes, and numbers as written", () => {
    expect([textAt(file, "$.plain"), textAt(file, "$.quoted"), textAt(file, "$.single")]).toEqual([
      "1.50",
      "tab\there",
      "it's",
    ]);
  });

  test("gives block scalars as they read", () => {
    expect([textAt(file, "$.block"), textAt(file, "$.folded")]).toEqual(["line 1\nline 2\n", "one two"]);
  });

  test("fills in aliases", () => {
    expect(textAt(file, "$.alias")).toBe("hello");
  });

  test("gives the value of the key on a list item's line", () => {
    expect([textAt(file, "$.steps[0]"), textAt(file, "$.steps[1]")]).toEqual(["web", "actions/checkout@v4"]);
  });

  test("gives nothing for maps", () => {
    expect(textAt(file, "$.map")).toBeNull();
  });

  test("finds the entries of each document in a file with several", () => {
    const several = new YamlFile("a: 1\n---\nb: two\n", "test.yaml", { copyIndent: "  " });
    const documents = several.nodes.filter((node: OutlineNode) => node.kind === "document");
    const entry = documents[1]?.children.find((node) => node.kind === "entry");
    expect(entry && several.syntax.textOf(entry)).toBe("two");
  });
});
