import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { useLanguage } from "../../../src/shared/i18n.ts";
import type { Language, OpenedFile } from "../../../src/formats/core/language.ts";
import { languageOf } from "../../../src/formats/languages.ts";
import { DEFAULT_SETTINGS } from "../../../src/settings/settings.ts";
import {
  FIREFOX_ERROR_NAMESPACE,
  isElement,
  isProcessingInstruction,
  XHTML_NAMESPACE,
} from "../../../src/formats/xml/nodes.ts";
import { parseXmlText, readFileAsPage } from "../../../src/formats/xml/page-reader.ts";
import { errorReport } from "../support/xml.ts";

/**
 * Returns the language of a file name, and fails the test if there is none.
 *
 * @param fileName - The file name.
 * @returns The language.
 * @throws When no language opens such files.
 */
function languageFor(fileName: string): Language {
  const language = languageOf(fileName);
  if (!language) throw new Error(`No language opens ${fileName}`);
  return language;
}

/**
 * Reads a file from its text with the language its name picks.
 *
 * @param text - The text of the file.
 * @param fileName - Its name.
 * @returns The file.
 */
const read = (text: string, fileName: string): OpenedFile<object> =>
  languageFor(fileName).read(text, fileName, DEFAULT_SETTINGS);

/**
 * Returns the elements among the top-level nodes of an XML file.
 *
 * @param file - The file.
 * @returns The elements.
 */
const elementsOf = (file: OpenedFile<object>): Element[] => (file.nodes as readonly Node[]).filter(isElement);

const MISMATCH = "error on line 3 at column 11: Opening and ending tag mismatch: c line 3 and d\n";
const FIREFOX_MISMATCH =
  "XML Parsing Error: mismatched tag. Expected: </b>.\nLocation: file:///C:/a.xml\nLine Number 1, Column 10:";

/**
 * Runs a test with a parser that answers some texts the way a browser does, and parses every
 * other text as happy-dom does.
 *
 * @remarks
 * happy-dom reports errors as Chromium does, but does not find its reports again by their
 * namespace, so the reports a test needs are built by hand.
 *
 * @param answers - What the parser gives for each of the texts.
 * @param run - The test.
 */
function withBrowserParser(answers: ReadonlyMap<string, () => Document>, run: () => void): void {
  const RealParser = DOMParser;
  /** Parses like a browser, with the answers given. */
  class BrowserParser {
    /**
     * Parses a text.
     *
     * @param source - The text.
     * @param type - Its type.
     * @returns The answer for the text, or what happy-dom gives.
     */
    parseFromString(source: string, type: DOMParserSupportedType): Document {
      return answers.get(source)?.() ?? new RealParser().parseFromString(source, type);
    }
  }
  Object.assign(globalThis, { DOMParser: BrowserParser });
  try {
    run();
  } finally {
    Object.assign(globalThis, { DOMParser: RealParser });
  }
}

/**
 * Wraps an element as the document a parser gives, with the element as its only node.
 *
 * @remarks
 * The element belongs to the test's HTML document, because happy-dom does not find XHTML
 * elements by namespace in XML documents.
 *
 * @param root - The element.
 * @returns The document, as far as the reader uses it.
 */
const documentOf = (root: Element): Document => ({ documentElement: root, childNodes: [root] }) as unknown as Document;

/**
 * Builds what Chromium gives for a text that is not well-formed: the part it read, with its
 * report first in the root element.
 *
 * @param part - The part read, closed so that it parses.
 * @param message - The text of the report.
 * @returns The document.
 */
function readUpToError(part: string, message: string): Document {
  const root = document.importNode(new DOMParser().parseFromString(part, "application/xml").documentElement, true);
  root.prepend(errorReport(message));
  return documentOf(root);
}

/**
 * Builds what Chromium gives when nothing could be read: its report alone in a page of its own.
 *
 * @returns The document.
 */
function nothingRead(): Document {
  const page = document.createElementNS(XHTML_NAMESPACE, "html");
  const body = page.appendChild(document.createElementNS(XHTML_NAMESPACE, "body"));
  body.appendChild(errorReport("error on line 1 at column 1: Start tag expected, '<' not found"));
  return documentOf(page);
}

/**
 * Builds what Firefox gives for a text that is not well-formed: its report alone.
 *
 * @param message - The text of the report, before the broken line.
 * @returns The document.
 */
function firefoxReport(message: string): Document {
  const escaped = message.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return new DOMParser().parseFromString(
    `<parsererror xmlns="${FIREFOX_ERROR_NAMESPACE}">${escaped}<sourcetext>-^</sourcetext></parsererror>`,
    "application/xml",
  );
}

beforeAll(() => {
  useLanguage("en");
});

afterAll(() => {
  useLanguage("auto");
});

describe("reading a file from its text", () => {
  test("keeps the name and the exact text in every language", () => {
    for (const [fileName, text] of [
      ["order.xml", "<order>\r\n  <id>1</id>\r\n</order>\r\n"],
      ["data.json", '{\n  "a": [1, 2]\n}\n'],
      ["config.yaml", "a:\n  - 1\n  - 2\n"],
      ["config.yml", "a: 1"],
    ] as const) {
      const file = read(text, fileName);
      expect(file.fileName).toBe(fileName);
      expect(file.sourceText).toBe(text);
      expect(file.isSourceRebuilt).toBe(false);
      expect(file.error).toBeNull();
      expect(file.nodes.length).toBeGreaterThan(0);
    }
  });

  test("names the language in the title of an error and says where the error is", () => {
    const mismatch = "error on line 1 at column 9: Opening and ending tag mismatch: b line 1 and a\n";
    withBrowserParser(new Map([["<a><b></a>", () => readUpToError("<a><b/></a>", mismatch)]]), () => {
      for (const [text, fileName, title] of [
        ["<a><b></a>", "a.xml", "This file is not well-formed XML"],
        ['{"a": 1,}', "a.json", "This file is not valid JSON"],
        ["a: [1\n", "a.yaml", "This file is not valid YAML"],
      ] as const) {
        const file = read(text, fileName);
        expect(file.errorTitle).toBe(title);
        expect(file.error?.position).toBeDefined();
      }
    });
  });
});

describe("reading XML from its text", () => {
  test("puts the declaration first, also after a byte order mark", () => {
    for (const text of [
      '<?xml version="1.0" encoding="UTF-8"?>\n<a/>',
      '\uFEFF<?xml version="1.0" encoding="UTF-8"?><a/>',
    ]) {
      const [first, ...rest] = read(text, "a.xml").nodes as readonly Node[];
      expect(first && isProcessingInstruction(first) ? first.data : null).toBe('version="1.0" encoding="UTF-8"');
      expect(rest.filter(isElement).map((node) => node.localName)).toEqual(["a"]);
    }
  });

  test("counts the elements and how deeply they nest", () => {
    expect(read("<a><b><c/></b><b/></a>", "a.xml").stats).toEqual({ entries: 4, depth: 3 });
  });

  test("shows the part before an error and says where the error is", () => {
    const text = "<a>\n  <b>x</b>\n  <c>y</d>\n</a>";
    const answers = new Map([[text, () => readUpToError("<a>\n  <b>x</b>\n  <c>y</c></a>", MISMATCH)]]);
    withBrowserParser(answers, () => {
      const file = read(text, "a.xml");
      expect(file.error).toEqual({
        message: "Opening and ending tag mismatch: c line 3 and d",
        position: { line: 3, column: 11 },
      });
      expect(file.stopsAtError).toBe(true);
      expect(file.sourceText).toBe(text);
      const [root, ...others] = elementsOf(file);
      expect(others).toEqual([]);
      expect(root?.localName).toBe("a");
      expect(root?.getElementsByTagNameNS(XHTML_NAMESPACE, "parsererror").length).toBe(0);
      expect(Array.from(root?.children ?? [], (child) => child.localName)).toEqual(["b", "c"]);
    });
  });

  test("has an error and no nodes when nothing could be read", () => {
    const texts = ["", "   ", "not xml"];
    withBrowserParser(new Map(texts.map((text) => [text, nothingRead])), () => {
      for (const text of texts) {
        const file = read(text, "a.xml");
        expect(file.error?.position).toEqual({ line: 1, column: 1 });
        expect(file.nodes).toEqual([]);
        expect(file.sourceText).toBe(text);
      }
    });
  });

  test("reads Firefox's error report and parses the part before the error", () => {
    const text = "<a><b>x</a>";
    withBrowserParser(new Map([[text, () => firefoxReport(FIREFOX_MISMATCH)]]), () => {
      const content = parseXmlText(text);
      expect(content.rawText).toBe(text);
      expect(content.nodes.map((node) => (isElement(node) ? node.namespaceURI : null))).toEqual([
        FIREFOX_ERROR_NAMESPACE,
        null,
      ]);
      const file = read(text, "a.xml");
      expect(file.error).toEqual({ message: "mismatched tag. Expected: </b>.", position: { line: 1, column: 10 } });
      expect(elementsOf(file).map((element) => element.outerHTML)).toEqual(["<a><b>x</b></a>"]);
    });
  });

  test("shows nothing from Firefox's report when the error comes before any markup", () => {
    const text = "x<a/>";
    const report = "XML Parsing Error: syntax error\nLocation: file:///C:/a.xml\nLine Number 1, Column 1:";
    const empty = "XML Parsing Error: no root element found\nLocation: file:///C:/a.xml\nLine Number 1, Column 1:";
    const answers = new Map([
      [text, () => firefoxReport(report)],
      ["", () => firefoxReport(empty)],
    ]);
    withBrowserParser(answers, () => {
      const file = read(text, "a.xml");
      expect(file.error).toEqual({ message: "syntax error", position: { line: 1, column: 1 } });
      expect(file.nodes).toEqual([]);
    });
  });
});

describe("reading a file again as the page", () => {
  /**
   * Answers every request with the given bytes, as a browser does with `x-user-defined`, which
   * turns each byte above 127 into a character from U+F780 on.
   *
   * @param bytes - The bytes of the file, or null for a request that fails.
   * @returns What the requests were for.
   */
  function answerWith(bytes: readonly number[] | null): string[] {
    const asked: string[] = [];
    /** A request that answers with the bytes. */
    class FakeRequest {
      #url = "";
      #mimeType = "";
      responseText = "";
      /**
       * Remembers what is asked for.
       *
       * @param _method - The method.
       * @param url - The address.
       */
      open(_method: string, url: string): void {
        this.#url = url;
      }
      /**
       * Remembers how the answer is read.
       *
       * @param mimeType - The type.
       */
      overrideMimeType(mimeType: string): void {
        this.#mimeType = mimeType;
      }
      /**
       * Answers.
       *
       * @throws When the request fails.
       */
      send(): void {
        asked.push(`${this.#url} ${this.#mimeType}`);
        if (!bytes) throw new Error("NetworkError");
        this.responseText = String.fromCharCode(...bytes.map((byte) => (byte < 0x80 ? byte : 0xf700 + byte)));
      }
    }
    Object.assign(globalThis, { content: { XMLHttpRequest: FakeRequest } });
    return asked;
  }

  afterAll(() => {
    Reflect.deleteProperty(globalThis, "content");
  });

  test("decodes the bytes by the encoding the file declares", () => {
    const asked = answerWith([
      ...new TextEncoder().encode('<?xml version="1.0" encoding="ISO-8859-1"?><a>'),
      0xe4,
      ...new TextEncoder().encode("</a>"),
    ]);
    expect(readFileAsPage("file:///C:/a.xml")).toBe('<?xml version="1.0" encoding="ISO-8859-1"?><a>ä</a>');
    expect(asked).toEqual(["file:///C:/a.xml text/plain; charset=x-user-defined"]);
  });

  test("decodes UTF-8 and drops its byte order mark", () => {
    answerWith([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("<a>€</a>")]);
    expect(readFileAsPage("file:///C:/a.xml")).toBe("<a>€</a>");
  });

  test("asks no web server, which could do something again", () => {
    const asked = answerWith([0x3c]);
    expect(readFileAsPage("https://api.example.com/orders")).toBeNull();
    expect(asked).toEqual([]);
  });

  test("gives null when the file can't be read", () => {
    answerWith(null);
    expect(readFileAsPage("file:///C:/gone.xml")).toBeNull();
  });
});
