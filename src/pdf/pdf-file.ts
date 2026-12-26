import {
  binaryText,
  type PdfDictionary,
  PdfName,
  PdfParser,
  PdfReference,
  PdfSyntaxError,
  type PdfValue,
} from "./pdf-values";

/** What starts an object, such as `12 0 obj`, or the trailer that says where the document starts. */
const START = /\b(\d{1,10})[\0\t\n\f\r ]{1,20}\d{1,5}[\0\t\n\f\r ]{1,20}obj|\btrailer/g;

/** An object that is a whole number, such as the length of a stream before it. */
const WHOLE_NUMBER =
  /\b(\d{1,10})[\0\t\n\f\r ]{1,20}\d{1,5}[\0\t\n\f\r ]{1,20}obj[\0\t\n\f\r ]{1,20}(\d{1,10})[\0\t\n\f\r ]{1,20}endobj/g;

/** An object of the file: its value, and its data if it is a stream. */
interface PdfObject {
  /** The value. Of a stream, its dictionary. */
  readonly value: PdfValue;
  /** The data of a stream, as it is in the file. */
  readonly data?: Uint8Array;
}

/**
 * The objects of a PDF.
 *
 * @remarks
 * It reads the file from start to end instead of following its table of positions, so it needs
 * no table that is correct. A PDF that was changed has the new objects after the old ones, with
 * the same numbers, so the last object with a number is the one that counts.
 */
export class PdfFile {
  /** Whether the file is encrypted. */
  readonly isEncrypted: boolean;
  /** The catalog, which leads to everything in the document. */
  readonly catalog: PdfDictionary;
  readonly #objects: ReadonlyMap<number, PdfObject>;

  /**
   * Creates a file from its objects.
   *
   * @param objects - The objects, by their numbers.
   * @param trailer - The dictionary that says where the document starts.
   */
  private constructor(objects: ReadonlyMap<number, PdfObject>, trailer: PdfDictionary) {
    this.#objects = objects;
    this.isEncrypted = trailer.has("Encrypt");
    this.catalog = this.dictionary(trailer.get("Root")) ?? new Map();
  }

  /**
   * Reads a PDF.
   *
   * @param bytes - The content of the file.
   * @returns The file.
   */
  static async read(bytes: Uint8Array): Promise<PdfFile> {
    const text = binaryText(bytes);
    const streams = new StreamReader(bytes, text);
    const objects = new Map<number, PdfObject>();
    let trailer: PdfDictionary = new Map();
    // Unpacking lets another PDF be read in between, so each has a pattern with a position of its own
    const starts = new RegExp(START);
    for (let start = starts.exec(text); start; start = starts.exec(text)) {
      const parser = new PdfParser(text, starts.lastIndex);
      const value = readValue(parser);
      // Going on where a damaged value stopped keeps a damaged file from being read over and over
      starts.lastIndex = parser.position;
      if (value === undefined) continue;
      const dictionary = value instanceof Map ? (value as PdfDictionary) : undefined;
      parser.skipGap();
      const data = dictionary && parser.skip("stream") ? streams.read(parser, dictionary.get("Length")) : undefined;
      starts.lastIndex = parser.position;
      // A table of positions may be a stream, whose dictionary is the trailer
      if (dictionary?.has("Root")) trailer = dictionary;
      if (start[1] === undefined) continue;
      objects.set(Number(start[1]), { value, ...(data ? { data } : {}) });
      if (data && dictionary && isName(dictionary.get("Type"), "ObjStm") && !trailer.has("Encrypt")) {
        for (const [id, inner] of await innerObjects(dictionary, data)) objects.set(id, { value: inner });
      }
    }
    return new PdfFile(objects, trailer);
  }

  /**
   * Follows a reference to its value.
   *
   * @param value - The value, or a reference to it.
   * @returns The value, null if there is none.
   */
  resolve(value: PdfValue | undefined): PdfValue {
    let current = value ?? null;
    for (let i = 0; i < 10 && current instanceof PdfReference; i++) {
      current = this.#objects.get(current.id)?.value ?? null;
    }
    return current;
  }

  /**
   * Returns a value as a dictionary.
   *
   * @param value - The value, or a reference to it.
   * @returns The dictionary, or undefined if it is none.
   */
  dictionary(value: PdfValue | undefined): PdfDictionary | undefined {
    const resolved = this.resolve(value);
    return resolved instanceof Map ? (resolved as PdfDictionary) : undefined;
  }

  /**
   * Returns a value as an array.
   *
   * @param value - The value, or a reference to it.
   * @returns The array, empty if it is none.
   */
  array(value: PdfValue | undefined): readonly PdfValue[] {
    const resolved = this.resolve(value);
    return Array.isArray(resolved) ? (resolved as readonly PdfValue[]) : [];
  }

  /**
   * Reads the content of a stream.
   *
   * @param value - The reference to the stream.
   * @returns The content, or undefined if there is none or it is packed in another way than Flate.
   */
  async content(value: PdfValue | undefined): Promise<Uint8Array | undefined> {
    const object = value instanceof PdfReference ? this.#objects.get(value.id) : undefined;
    const dictionary = this.dictionary(value);
    if (!object?.data || !dictionary) return undefined;
    const filter = this.resolve(dictionary.get("Filter"));
    const filters = filter instanceof PdfName ? [filter] : this.array(filter).map((each) => this.resolve(each));
    return unpack(object.data, filters);
  }
}

/**
 * Reads a value, or nothing where the file is damaged.
 *
 * @param parser - The parser, before the value.
 * @returns The value, or undefined if there is no well-formed one.
 * @throws When reading fails for another reason.
 */
function readValue(parser: PdfParser): PdfValue | undefined {
  try {
    return parser.value();
  } catch (error) {
    if (error instanceof PdfSyntaxError) return undefined;
    throw error;
  }
}

/** Reads the data of streams. */
class StreamReader {
  readonly #bytes: Uint8Array;
  readonly #text: string;
  /** The objects that are whole numbers, by the number of the object. Filled when first needed. */
  #wholeNumbers: ReadonlyMap<number, readonly number[]> | undefined;

  /**
   * Creates a reader for a file.
   *
   * @param bytes - The content of the file.
   * @param text - The same as text.
   */
  constructor(bytes: Uint8Array, text: string) {
    this.#bytes = bytes;
    this.#text = text;
  }

  /**
   * Reads the data of a stream.
   *
   * @remarks
   * An attached PDF has objects of its own, with the same numbers as the ones around it, so its
   * data must be skipped as a whole. That takes the right length, not just the next `endstream`.
   *
   * @param parser - The parser, right after `stream`. It goes on after the data.
   * @param length - The length the stream says it has, or the reference to it.
   * @returns The data.
   */
  read(parser: PdfParser, length: PdfValue | undefined): Uint8Array {
    if (!parser.skip("\r\n") && !parser.skip("\n")) parser.skip("\r");
    const start = parser.position;
    const lengths = length instanceof PdfReference ? this.#lengthsIn(length.id) : [length];
    const found = lengths.find((each) => typeof each === "number" && this.#endsAt(start + each));
    let end = typeof found === "number" ? start + found : this.#text.indexOf("endstream", start);
    if (end < 0) end = this.#text.length;
    parser.position = end;
    // Without a correct length, the line break before `endstream` is not part of the data
    if (found === undefined) end -= /\r?\n?$/.exec(this.#text.slice(Math.max(start, end - 2), end))?.[0].length ?? 0;
    return this.#bytes.subarray(start, end);
  }

  /**
   * Tells whether the data of a stream ends at a position.
   *
   * @param position - The position.
   * @returns Whether `endstream` comes next.
   */
  #endsAt(position: number): boolean {
    return /^[\0\t\n\f\r ]*endstream/.test(this.#text.slice(position, position + 20));
  }

  /**
   * Returns what the length in an object may be, which often comes after the stream.
   *
   * @param id - The number of the object.
   * @returns Every whole number an object with this number has, also in attached PDFs.
   */
  #lengthsIn(id: number): readonly number[] {
    if (!this.#wholeNumbers) {
      const matches = [...this.#text.matchAll(WHOLE_NUMBER)];
      const groups = Map.groupBy(matches, ([, number]) => Number(number));
      this.#wholeNumbers = new Map([...groups].map(([key, group]) => [key, group.map(([, , value]) => Number(value))]));
    }
    return this.#wholeNumbers.get(id) ?? [];
  }
}

/**
 * Reads the objects in a stream of objects.
 *
 * @param dictionary - The dictionary of the stream.
 * @param data - Its data.
 * @returns The number and value of each object.
 */
async function innerObjects(dictionary: PdfDictionary, data: Uint8Array): Promise<[id: number, value: PdfValue][]> {
  const filter = dictionary.get("Filter") ?? [];
  const content = await unpack(data, filter instanceof PdfName ? [filter] : Array.isArray(filter) ? filter : []);
  const first = dictionary.get("First");
  if (!content || typeof first !== "number") return [];
  const text = binaryText(content);
  const numbers = text.slice(0, first).match(/\d+/g)?.map(Number) ?? [];
  const objects: [number, PdfValue][] = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    const [id = 0, offset = 0] = numbers.slice(i, i + 2);
    const value = readValue(new PdfParser(text, first + offset));
    if (value !== undefined) objects.push([id, value]);
  }
  return objects;
}

/**
 * Unpacks the data of a stream.
 *
 * @param data - The data.
 * @param filters - How it is packed, none if it isn't.
 * @returns The content, or undefined if it is packed in another way than Flate.
 */
async function unpack(data: Uint8Array, filters: readonly PdfValue[]): Promise<Uint8Array | undefined> {
  let content = data;
  for (const filter of filters) {
    if (!isName(filter, "FlateDecode") && !isName(filter, "Fl")) return undefined;
    content = await inflate(content);
  }
  return content;
}

/**
 * Inflates data in zlib format.
 *
 * @remarks
 * The data of a stream may have a line break after it that belongs to the file. The browser
 * reports it as an error once everything is inflated, so what came before the error counts.
 *
 * @param data - The data.
 * @returns The inflated data.
 */
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const { readable, writable } = new DecompressionStream("deflate");
  const writer = writable.getWriter();
  // An error here reaches the reader too, which is where it is handled
  const written = Promise.allSettled([writer.write(data.slice()), writer.close()]);
  const reader = readable.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  try {
    for (let { done, value } = await reader.read(); !done && value; { done, value } = await reader.read()) {
      chunks.push(value);
    }
  } catch {
    // Damaged data, or something after its end
  }
  await written;
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

/**
 * Tells whether a value is a name.
 *
 * @param value - The value.
 * @param text - The name, without its slash.
 * @returns Whether it is.
 */
function isName(value: PdfValue | undefined, text: string): boolean {
  return value instanceof PdfName && value.text === text;
}
