import { describe, expect, test } from "bun:test";
import { decodeFile } from "../../../../src/formats/core/decode.ts";

/**
 * Encodes a text as UTF-8.
 *
 * @param text - The text.
 * @returns Its bytes.
 */
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

/**
 * Encodes a text with one byte per character, for texts that only use the first 256 characters.
 *
 * @param text - The text.
 * @returns Its bytes.
 */
const bytesOf = (text: string): Uint8Array => Uint8Array.from(text, (character) => character.charCodeAt(0));

/**
 * Encodes a text as UTF-16 without a byte order mark.
 *
 * @param text - The text.
 * @param littleEndian - Whether the low byte of each unit comes first.
 * @returns Its bytes.
 */
function utf16(text: string, littleEndian: boolean): Uint8Array {
  const bytes = new Uint8Array(text.length * 2);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < text.length; index++) view.setUint16(index * 2, text.charCodeAt(index), littleEndian);
  return bytes;
}

/**
 * Joins bytes into one array.
 *
 * @param parts - The bytes, in order.
 * @returns All of them.
 */
const join = (...parts: readonly (Uint8Array | readonly number[])[]): Uint8Array =>
  Uint8Array.from(parts.flatMap((part) => Array.from(part)));

const TEXT = "<?xml version=\"1.0\"?>\n<a b='Grüße'>€ 𝄞 ✓</a>";

describe("decodeFile", () => {
  test("reads UTF-8 when nothing says otherwise", () => {
    expect(decodeFile(utf8(TEXT))).toBe(TEXT);
    expect(decodeFile(utf8('{"name": "Zoë"}'))).toBe('{"name": "Zoë"}');
  });

  test("leaves out a UTF-8 byte order mark", () => {
    expect(decodeFile(join([0xef, 0xbb, 0xbf], utf8("a: ä\n")))).toBe("a: ä\n");
  });

  test("reads UTF-16 by its byte order mark, in both byte orders", () => {
    expect(decodeFile(join([0xff, 0xfe], utf16(TEXT, true)))).toBe(TEXT);
    expect(decodeFile(join([0xfe, 0xff], utf16(TEXT, false)))).toBe(TEXT);
  });

  test("reads UTF-16 without a byte order mark by how the declaration starts", () => {
    expect(decodeFile(utf16(TEXT, true))).toBe(TEXT);
    expect(decodeFile(utf16(TEXT, false))).toBe(TEXT);
  });

  test("reads the encoding the declaration names", () => {
    const text = '<?xml version="1.0" encoding="ISO-8859-1"?><a>Grüße</a>';
    expect(decodeFile(bytesOf(text))).toBe(text);
    const prefix = '<?xml version="1.0" encoding="windows-1252"?><a>';
    expect(decodeFile(join(bytesOf(prefix), [0x80], bytesOf("</a>")))).toBe(`${prefix}€</a>`);
  });

  test("accepts single quotes, spaces around the equals sign and any case in the declaration", () => {
    const text = "<?xml version='1.0' encoding = 'iso-8859-1' standalone='yes'?><a>ä</a>";
    expect(decodeFile(bytesOf(text))).toBe(text);
  });

  test("lets a byte order mark win over the declaration", () => {
    const text = '<?xml version="1.0" encoding="ISO-8859-1"?><a>ä</a>';
    expect(decodeFile(join([0xef, 0xbb, 0xbf], utf8(text)))).toBe(text);
  });

  test("reads an encoding it does not know as UTF-8", () => {
    for (const label of ["x-made-up", "iso-2022-kr"]) {
      const text = `<?xml version="1.0" encoding="${label}"?><a>ä</a>`;
      expect(decodeFile(utf8(text))).toBe(text);
    }
  });

  test("reads a declared UTF-16 as UTF-8 when the declaration is one byte per character", () => {
    const text = '<?xml version="1.0" encoding="UTF-16"?><a>ä</a>';
    expect(decodeFile(utf8(text))).toBe(text);
  });

  test("only looks at a declaration at the very start", () => {
    for (const text of [
      '<a encoding="ISO-8859-1">ä</a>',
      '<?xml-stylesheet href="a.xsl" encoding="ISO-8859-1"?><a>ä</a>',
      ' <?xml version="1.0" encoding="ISO-8859-1"?><a>ä</a>',
    ]) {
      expect(decodeFile(utf8(text))).toBe(text);
    }
  });

  test("turns bytes that are not UTF-8 into the replacement character", () => {
    expect(decodeFile(Uint8Array.from([0x61, 0xff, 0x62]))).toBe("a�b");
  });

  test("reads an empty file, and one shorter than a byte order mark", () => {
    expect(decodeFile(new Uint8Array())).toBe("");
    expect(decodeFile(Uint8Array.from([0xef, 0xbb]))).toBe("�");
    expect(decodeFile(Uint8Array.from([0xff]))).toBe("�");
  });
});
