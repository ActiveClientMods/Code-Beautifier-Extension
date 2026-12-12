/** Byte order marks, with the encoding each one stands for. */
const BYTE_ORDER_MARKS: readonly (readonly [bytes: readonly number[], encoding: string])[] = [
  [[0xef, 0xbb, 0xbf], "utf-8"],
  [[0xff, 0xfe], "utf-16le"],
  [[0xfe, 0xff], "utf-16be"],
];

/** How `<?` starts in UTF-16 without a byte order mark, with the encoding it shows. */
const UTF16_STARTS: readonly (readonly [bytes: readonly number[], encoding: string])[] = [
  [[0x3c, 0x00, 0x3f, 0x00], "utf-16le"],
  [[0x00, 0x3c, 0x00, 0x3f], "utf-16be"],
];

/** The encoding named in an XML declaration. */
const DECLARED_ENCODING = /^<\?xml\s[^?>]*?\bencoding\s*=\s*["']([A-Za-z][\w.:-]*)["']/;

/** How many bytes at the start are searched for a declaration. */
const DECLARATION_BYTES = 1024;

/**
 * Turns the bytes of a file into text, the way browsers read XML.
 *
 * @remarks
 * A byte order mark decides first, then `<?` in UTF-16, then the encoding an XML declaration
 * names. Everything else, and an encoding the browser does not know, is read as UTF-8. Bytes
 * that do not fit the encoding become the replacement character. The byte order mark is not
 * part of the text.
 *
 * @param bytes - The content of the file.
 * @returns The text.
 */
export function decodeFile(bytes: Uint8Array): string {
  const marked = BYTE_ORDER_MARKS.find(([mark]) => startsWith(bytes, mark));
  if (marked) return new TextDecoder(marked[1]).decode(bytes.subarray(marked[0].length));
  const utf16 = UTF16_STARTS.find(([start]) => startsWith(bytes, start));
  if (utf16) return new TextDecoder(utf16[1]).decode(bytes);
  const head = String.fromCharCode(...bytes.subarray(0, DECLARATION_BYTES));
  return decoderFor(DECLARED_ENCODING.exec(head)?.[1]).decode(bytes);
}

/**
 * Returns whether some bytes start with others.
 *
 * @param bytes - The bytes.
 * @param start - What they may start with.
 * @returns Whether they do.
 */
function startsWith(bytes: Uint8Array, start: readonly number[]): boolean {
  return start.every((byte, index) => bytes[index] === byte);
}

/**
 * Returns a decoder for an encoding a file declares.
 *
 * @param label - The encoding's name, such as `ISO-8859-1`, or undefined if the file names none.
 * @returns Its decoder, or one for UTF-8 if the label is missing or unknown. A file whose
 *   declaration could be read byte by byte is not UTF-16, whatever it says.
 */
function decoderFor(label: string | undefined): TextDecoder {
  if (label !== undefined) {
    try {
      const decoder = new TextDecoder(label);
      if (!decoder.encoding.startsWith("utf-16") && decoder.encoding !== "replacement") return decoder;
    } catch {
      // An encoding the browser does not know
    }
  }
  return new TextDecoder("utf-8");
}
