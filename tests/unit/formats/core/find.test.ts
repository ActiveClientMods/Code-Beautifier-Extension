import { describe, expect, test } from "bun:test";
import { findMatches, type SearchMatch } from "../../../../src/formats/core/find.ts";
import { DEFAULT_SEARCH_OPTIONS, TextQuery } from "../../../../src/formats/core/query.ts";
import { LayoutPolicy } from "../../../../src/formats/xml/layout.ts";
import { XmlSyntax } from "../../../../src/formats/xml/xml-syntax.ts";
import { CLASS } from "../../../../src/view/classes.ts";
import { findTextRanges } from "../../../../src/view/tree/text-ranges.ts";
import { parseXml } from "../../support/xml.ts";

const policy = new LayoutPolicy({ inlineTextMaxLength: 60, openingTagMaxLength: 100 });

/** An Atom entry like the one in samples/atom-feed.xml: escaped HTML next to real elements. */
const FEED = parseXml(
  `<feed>
  <content type="html">&lt;p&gt;Escaped &amp;amp; HTML&lt;/p&gt;</content>
  <div>
    <p>The XML spec calls a well-formedness error <strong>fatal</strong> and stops there.</p>
    <p>Short</p>
  </div>
  <note>Tom &amp; Jerry – a dash from a character reference</note>
</feed>`,
);

/**
 * Searches the feed.
 *
 * @param text - The text to find, matched as the search box does by default.
 * @returns Each match as the element name or node type, with `/` before closing tags.
 */
function find(text: string): string[] {
  return findMatches([FEED], query(text), new XmlSyntax(policy, new Set([FEED]))).map(describeMatch);
}

/**
 * Creates a query with the default options of the search box.
 *
 * @param text - The text to find.
 * @returns The query.
 */
function query(text: string): TextQuery {
  return new TextQuery(text, DEFAULT_SEARCH_OPTIONS);
}

/**
 * Describes a match for comparing in a test.
 *
 * @param match - The match.
 * @returns For example `p`, `/p` for its closing tag, or `#text` for a text line.
 */
function describeMatch({ node, isClosingLine }: SearchMatch<Node>): string {
  return (isClosingLine ? "/" : "") + node.nodeName;
}

describe("findMatches", () => {
  test("a tag finds the elements, not text that only looks like it", () => {
    expect(find("<p>")).toEqual(["p", "p"]);
  });

  test("a closing tag finds the closing tag's own line, or the one line of an element drawn inline", () => {
    expect(find("</p>")).toEqual(["/p", "p"]);
    expect(find("</strong>")).toEqual(["strong"]);
  });

  test("escaped text is found as it is shown", () => {
    expect(find("&lt;p&gt;")).toEqual(["content"]);
    expect(find("&amp;amp;")).toEqual(["content"]);
    expect(find("tom &amp; jerry")).toEqual(["note"]);
  });

  test("a bare ampersand finds every escaped one", () => {
    expect(find("&")).toEqual(["content", "note"]);
  });

  test("characters from character references are found as characters", () => {
    expect(find("–")).toEqual(["note"]);
  });

  test("attributes are found with their quotes", () => {
    expect(find('type="html"')).toEqual(["content"]);
    expect(find("type=html")).toEqual([]);
  });

  test("text of a long element is found on its own line", () => {
    expect(find("well-formedness")).toEqual(["#text"]);
  });

  test("lines come in document order, the opening tag before what is inside and the closing tag", () => {
    expect(find("p>")).toEqual(["p", "/p", "p"]);
    expect(find("e")).toEqual(["feed", "content", "#text", "#text", "note", "/feed"]);
  });

  test("characters that are special in patterns are matched literally", () => {
    expect(find(".*")).toEqual([]);
    expect(find("[")).toEqual([]);
    expect(find("(")).toEqual([]);
    expect(find("a dash")).toEqual(["note"]);
  });

  test("comments are searched as written", () => {
    const root = parseXml("<root><!-- a note --></root>");
    expect(
      findMatches([root], query("<!-- a note -->"), new XmlSyntax(policy, new Set([root]))).map(describeMatch),
    ).toEqual(["#comment"]);
  });
});

describe("findTextRanges", () => {
  /**
   * Builds lines of the view, each from spans of text.
   *
   * @param lines - The lines, each a list of spans as class and text.
   * @returns The tree.
   */
  function view(lines: (readonly [string, string])[][]): HTMLElement {
    const tree = document.createElement("div");
    for (const spans of lines) {
      const line = tree.appendChild(document.createElement("div"));
      line.className = CLASS.line;
      for (const [className, text] of spans) {
        const span = line.appendChild(document.createElement("span"));
        span.className = className;
        span.textContent = text;
      }
    }
    return tree;
  }

  test("finds hits that span several spans of a line", () => {
    const tree = view([
      [
        [CLASS.punctuation, "<"],
        [CLASS.tagName, "p"],
        [CLASS.punctuation, ">"],
      ],
    ]);
    expect(findTextRanges(tree, query("<p>"), 10).map(String)).toEqual(["<p>"]);
  });

  test("does not join the end of one line with the start of the next", () => {
    const tree = view([[[CLASS.text, "ab"]], [[CLASS.text, "cd"]]]);
    expect(findTextRanges(tree, query("bc"), 10)).toHaveLength(0);
  });

  test("skips the badges and the closing tag shown on a folded line", () => {
    const tree = view([
      [
        [CLASS.tagName, "<p>"],
        [CLASS.foldedMore, "…"],
        [CLASS.foldedClosingTag, "</p>"],
        [CLASS.more, "… 3 more characters"],
      ],
    ]);
    expect(findTextRanges(tree, query("</p>"), 10)).toHaveLength(0);
    expect(findTextRanges(tree, query("more"), 10)).toHaveLength(0);
    expect(findTextRanges(tree, query("<p>"), 10)).toHaveLength(1);
  });

  test("stops at the limit", () => {
    const tree = view([[[CLASS.text, "aaaa"]]]);
    expect(findTextRanges(tree, query("a"), 3)).toHaveLength(3);
  });
});
