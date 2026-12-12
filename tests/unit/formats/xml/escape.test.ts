import { describe, expect, test } from "bun:test";
import { escapeAttribute, escapeText, escapeVerbatimText } from "../../../../src/formats/xml/escape.ts";

describe("escapeText", () => {
  test("escapes markup characters", () => {
    expect(escapeText(`a < b && c > d`)).toBe("a &lt; b &amp;&amp; c &gt; d");
  });

  test("leaves quotes and line breaks alone", () => {
    expect(escapeText(`"it's"\n`)).toBe(`"it's"\n`);
  });
});

describe("escapeVerbatimText", () => {
  test("keeps > except where it would close a CDATA section", () => {
    expect(escapeVerbatimText("a > b ]]> c")).toBe("a > b ]]&gt; c");
  });

  test("keeps carriage returns visible as character references", () => {
    expect(escapeVerbatimText("a\r\nb & <c>")).toBe("a&#13;\nb &amp; &lt;c>");
  });
});

describe("escapeAttribute", () => {
  test("escapes what would end or change the value", () => {
    expect(escapeAttribute(`say "hi" & <wave>`)).toBe("say &quot;hi&quot; &amp; &lt;wave>");
  });

  test("keeps whitespace characters that parsers would normalize", () => {
    expect(escapeAttribute("a\tb\nc\rd")).toBe("a&#9;b&#10;c&#13;d");
  });

  test("leaves apostrophes alone, because values are written in double quotes", () => {
    expect(escapeAttribute("it's")).toBe("it's");
  });
});
