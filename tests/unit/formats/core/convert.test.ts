import { describe, expect, test } from "bun:test";
import { parse, parseAllDocuments } from "yaml";
import { JsonFile } from "../../../../src/formats/json/json-file.ts";
import type { OutlineNode } from "../../../../src/formats/core/outline-node.ts";
import { YamlFile } from "../../../../src/formats/yaml/yaml-file.ts";

/**
 * Opens YAML text the way the extension does.
 *
 * @param text - The YAML.
 * @returns The file.
 */
function openYaml(text: string): YamlFile {
  return new YamlFile(text, "test.yaml", { copyIndent: "  " });
}

/**
 * Finds the entry a path selects.
 *
 * @param file - The opened file.
 * @param path - The entry's path.
 * @returns The entry.
 */
function entryAt(file: JsonFile | YamlFile, path: string): OutlineNode | null {
  return file.syntax.paths.findAll(path)?.[0] ?? null;
}

describe("Copy as JSON", () => {
  const yaml = [
    "name: web",
    "replicas: 3",
    "big: 12345678901234567890",
    "ratio: 1.50",
    "base: &base {cpu: 100m}",
    "limits: *base",
    "script: |",
    "  echo one",
    "  echo two",
    "tags: [a, b]",
  ].join("\n");

  test("gives the same data as the YAML", () => {
    const json = openYaml(yaml).syntax.conversion.convert(null, "  ");
    expect(JSON.parse(json) as unknown).toEqual(parse(yaml) as unknown);
  });

  test("keeps large integers exact", () => {
    expect(openYaml(yaml).syntax.conversion.convert(null, "  ")).toContain('"big": 12345678901234567890,');
  });

  test("indents with the indentation of Copy and ends with a line break", () => {
    expect(openYaml("a:\n  b: 1\n").syntax.conversion.convert(null, "    ")).toBe(
      '{\n    "a": {\n        "b": 1\n    }\n}\n',
    );
  });

  test("gives the selected entry only", () => {
    const file = openYaml(yaml);
    const limits = entryAt(file, "$.limits");
    expect(limits && file.syntax.conversion.convert(limits, "")).toBe('{"cpu":"100m"}\n');
  });

  test("makes a list of the documents of a file with several", () => {
    const text = "a: 1\n---\nb: 2\n";
    const json = openYaml(text).syntax.conversion.convert(null, "");
    expect(JSON.parse(json) as unknown).toEqual(parseAllDocuments(text).map((document) => document.toJS() as unknown));
  });
});

describe("Copy as YAML", () => {
  const text = String.raw`{"name": "web", "id": 9007199254740993, "price": 1.5, "lines": "one\ntwo", "items": [{"sku": "A"}, {"sku": "B"}], "empty": {}}`;

  test("gives the same data as the JSON", () => {
    const converted = new JsonFile(text, "test.json").syntax.conversion.convert(null, "  ");
    expect(parse(converted, { intAsBigInt: true }) as unknown).toEqual({
      name: "web",
      id: 9007199254740993n,
      price: 1.5,
      lines: "one\ntwo",
      items: [{ sku: "A" }, { sku: "B" }],
      empty: {},
    });
  });

  test("writes block style with the indentation of Copy", () => {
    const converted = new JsonFile('{"a": {"b": [1]}}', "test.json").syntax.conversion.convert(null, "    ");
    expect(converted).toBe("a:\n    b:\n        - 1\n");
  });

  test("gives the selected value only", () => {
    const file = new JsonFile(text, "test.json");
    const item = entryAt(file, "$.items[1]");
    expect(item && file.syntax.conversion.convert(item, "  ")).toBe("sku: B\n");
  });

  test("fails for a file that is not valid JSON", () => {
    expect(() => new JsonFile('{"a": 1,}', "test.json").syntax.conversion.convert(null, "  ")).toThrow();
  });
});
