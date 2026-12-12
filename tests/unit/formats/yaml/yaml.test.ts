import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { parseAllDocuments } from "yaml";
import { findMatches } from "../../../../src/formats/core/find.ts";
import { DEFAULT_SEARCH_OPTIONS, TextQuery } from "../../../../src/formats/core/query.ts";
import { Formatter } from "../../../../src/formats/core/formatter.ts";
import { YamlFile } from "../../../../src/formats/yaml/yaml-file.ts";
import type { OutlineNode } from "../../../../src/formats/core/outline-node.ts";

/**
 * Opens YAML text the way the extension does.
 *
 * @param text - The YAML.
 * @param copyIndent - The indentation per level of Copy.
 * @returns The file.
 */
function open(text: string, copyIndent = "  "): YamlFile {
  return new YamlFile(text, "test.yaml", { copyIndent });
}

/**
 * Returns what Copy gives for YAML text.
 *
 * @param text - The YAML.
 * @param copyIndent - The indentation per level of Copy.
 * @returns The formatted text.
 */
function format(text: string, copyIndent = "  "): string {
  const file = open(text, copyIndent);
  return new Formatter(file.syntax, copyIndent).formatAll(file.nodes);
}

/**
 * Parses YAML into the values of its documents.
 *
 * @param text - The YAML.
 * @returns The value of each document.
 */
function values(text: string): unknown[] {
  return parseAllDocuments(text, { logLevel: "error" }).map(
    (document) => document.toJS({ maxAliasCount: -1 }) as unknown,
  );
}

/**
 * Returns every entry of an outline, in document order.
 *
 * @param nodes - The top-level nodes.
 * @returns The entries.
 */
function entriesOf(nodes: readonly OutlineNode[]): OutlineNode[] {
  return nodes.flatMap((node) => [...(node.kind === "entry" ? [node] : []), ...entriesOf(node.children)]);
}

const SAMPLES = ["kubernetes-app.yaml", "github-workflow.yml", "yaml-features.yaml"].map((name) =>
  readFileSync(`samples/${name}`, "utf8"),
);

describe("YAML Copy", () => {
  test.each(SAMPLES.map((text, index) => [index, text]))("sample %i reads back the same", (_, text) => {
    expect(values(format(text))).toEqual(values(text));
  });

  test("reads back the same with a wider indentation", () => {
    for (const text of SAMPLES) expect(values(format(text, "    "))).toEqual(values(text));
  });

  test("keeps comments, anchors, tags and quotes as written", () => {
    const text = `# head\nbase: &b !!map # tail\n  'a': "x"\nuse: *b\n`;
    expect(format(text)).toBe(text);
  });

  test("re-indents nested maps and lists by level", () => {
    expect(format("a:\n      b: 1\n      c:\n          - x\n")).toBe("a:\n  b: 1\n  c:\n    - x\n");
  });

  test("writes the first key of a map in a list on the item's line", () => {
    expect(format("- \n  name: web\n  port: 80\n")).toBe("- name: web\n  port: 80\n");
  });

  test("keeps a block scalar's own indentation and line breaks", () => {
    const text = "run: |\n    echo one\n      indented\n\n    echo two\nnext: 1\n";
    expect(format(text)).toBe("run: |\n  echo one\n    indented\n\n  echo two\nnext: 1\n");
  });

  test("indents documents of a file with several under their ---", () => {
    expect(format("a: 1\n---\nb: 2\n")).toBe("---\n  a: 1\n---\n  b: 2\n");
  });
});

describe("YAML outline", () => {
  test("counts keys and list items, and how deeply they nest", () => {
    expect(open("a:\n  - b: 1\n    c: [1, 2]\n  - 3\nd: x\n").stats).toEqual({ entries: 6, depth: 3 });
  });

  test("line numbers match the copied text", () => {
    for (const text of SAMPLES) {
      const file = open(text);
      const formatter = new Formatter(file.syntax, "  ");
      const lines = formatter.formatAll(file.nodes).split("\n");
      const numbers = formatter.lineNumbers(file.nodes);
      expect(numbers.count).toBe(lines.length - 1);
      for (const [node, line] of numbers.start) {
        // A key written as a block scalar starts on the next line.
        const key = file.syntax.paths.stepOf(node).text;
        if (node.kind === "entry" && typeof node.key === "string" && !key.includes("\n")) {
          expect(lines[line - 1]).toContain(key);
        }
      }
    }
  });

  test("reports the first error with its line and column", () => {
    const file = open("server:\n  host: a\n port: 1\n");
    expect(file.error?.position).toEqual({ line: 3, column: 1 });
    expect(file.nodes.length).toBeGreaterThan(0);
  });

  test("search finds lines as they are shown", () => {
    const file = open("a: 1 # note\nlist:\n  - x\n");
    const found = findMatches(file.nodes, new TextQuery("1 # no", DEFAULT_SEARCH_OPTIONS), file.syntax).map(
      (match) => match.node.key,
    );
    expect(found).toEqual(["a"]);
  });
});

describe("YAML paths", () => {
  /**
   * Finds the entries a path selects in a file.
   *
   * @param source - The YAML.
   * @param path - The path.
   * @returns The keys of the entries, or null if the path cannot be read.
   */
  const keysOf = (source: string, path: string): (string | number | null)[] | null =>
    open(source)
      .syntax.paths.findAll(path)
      ?.map((node) => node.key) ?? null;

  test("every entry's path leads back to it", () => {
    const file = open(SAMPLES[2] ?? "");
    for (const entry of entriesOf(file.nodes)) {
      expect(file.syntax.paths.findAll(file.syntax.paths.pathOf(entry))).toContain(entry);
    }
  });

  test("writes keys that are not plain names in brackets and quotes", () => {
    const file = open('metadata:\n  labels:\n    app.kubernetes.io/name: web\n    "it\'s": 1\n');
    const paths = entriesOf(file.nodes).map((entry) => file.syntax.paths.pathOf(entry));
    expect(paths).toEqual([
      "$.metadata",
      "$.metadata.labels",
      "$.metadata.labels['app.kubernetes.io/name']",
      "$.metadata.labels['it\\'s']",
    ]);
  });

  test("a key on its list item's line leads to the item", () => {
    const source = "containers:\n  - name: web\n    image: nginx\n";
    expect(keysOf(source, "$.containers[0].name")).toEqual([0]);
    expect(keysOf(source, "$.containers[0].image")).toEqual(["image"]);
  });

  test("looks a path up in each document of a file with several", () => {
    const file = open("kind: A\n---\nkind: B\nspec: {}\n");
    expect(file.syntax.paths.findAll("$.spec")?.map((node) => node.key)).toEqual(["spec"]);
    expect(file.syntax.paths.findAll('$["kind"]')?.map((node) => node.parent?.key)).toEqual([1, 2]);
    expect(file.syntax.paths.findAll("$.missing")).toEqual([]);
    expect(file.syntax.paths.findAll("$.a b")).toBeNull();
  });

  test("selects every entry with * and at any depth with ..", () => {
    const source = "a:\n  x: 1\n  y: 2\nb:\n  - x: 3\n  - z: 4\n";
    expect(keysOf(source, "$.a.*")).toEqual(["x", "y"]);
    expect(keysOf(source, "$.b[*]")).toEqual([0, 1]);
    expect(keysOf(source, "$..x")).toEqual(["x", 0]);
    expect(keysOf(source, "$.b[-1]")).toEqual([1]);
  });

  test("filters entries by their values", () => {
    const source = [
      "containers:",
      "  - name: web",
      "    replicas: 3",
      "  - name: 'db'",
      "    replicas: 1",
      "    ports: [5432]",
      "  - name: cache",
      "    enabled: True",
    ].join("\n");
    const names = (path: string): string[] | null =>
      open(source)
        .syntax.paths.findAll(path)
        ?.map((node) => node.value ?? "") ?? null;
    expect(names("$.containers[?(@.name == 'db')]")).toEqual(["'db'"]);
    expect(names("$..[?(@.replicas > 1)]")).toEqual(["web"]);
    expect(names('$.containers[?@.name != "web"]')).toEqual(["'db'", "cache"]);
    expect(names("$.containers[?(@.ports)]")).toEqual(["'db'"]);
    expect(names("$.containers[?(@.enabled == true)]")).toEqual(["cache"]);
    expect(names("$.containers[?(@.name == web)]")).toBeNull();
  });

  test("tells paths from searches", () => {
    const { paths } = open("a: 1\n").syntax;
    expect(["$", "$.a", "$[0]", " $.a "].every((text) => paths.isPath(text))).toBe(true);
    expect(["${HOME}", "a.b", "/a"].some((text) => paths.isPath(text))).toBe(false);
  });
});
