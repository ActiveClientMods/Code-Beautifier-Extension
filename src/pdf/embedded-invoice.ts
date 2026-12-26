/**
 * Finds the e-invoice in a PDF, such as a ZUGFeRD or Factur-X invoice: an XML file embedded in it.
 *
 * @packageDocumentation
 */
import { getLog } from "../log/logging";
import { PdfFile } from "./pdf-file";
import { type PdfDictionary, PdfReference, PdfString, type PdfValue } from "./pdf-values";

/** The logger of how PDFs are read. */
const log = getLog("workspace", "pdf");

/** Why a PDF gives no invoice: it has none, or it is encrypted. */
export type PdfFailure = "pdf-without-invoice" | "pdf-encrypted";

/** The XML of the invoice in a PDF, or why there is none. */
export type PdfInvoice =
  | {
      /** Tells this result apart from a failure: the PDF has an invoice. */
      readonly ok: true;
      /** The content of the XML file. */
      readonly xml: Uint8Array;
    }
  | {
      /** Tells this result apart from a success: the PDF gives no invoice. */
      readonly ok: false;
      /** Why not. */
      readonly reason: PdfFailure;
    };

/** A file embedded in a PDF. */
interface EmbeddedFile {
  /** Its name, such as `factur-x.xml`. */
  readonly name: string;
  /** The reference to the stream with its content. */
  readonly stream: PdfReference;
}

/** How a PDF starts. */
const PDF_START = [0x25, 0x50, 0x44, 0x46, 0x2d];
/** The names the invoice has in ZUGFeRD, Factur-X and XRechnung, in lower case. The first one found counts. */
const INVOICE_NAMES = ["factur-x.xml", "xrechnung.xml", "zugferd-invoice.xml"];

/**
 * Tells whether a file is a PDF, whatever its name.
 *
 * @param bytes - The content of the file.
 * @returns Whether it is.
 */
export function isPdf(bytes: Uint8Array): boolean {
  return PDF_START.every((byte, index) => bytes[index] === byte);
}

/**
 * Reads the invoice in a PDF.
 *
 * @param bytes - The content of the PDF.
 * @returns The XML of the invoice, or why there is none.
 */
export async function readEmbeddedInvoice(bytes: Uint8Array): Promise<PdfInvoice> {
  const pdf = await PdfFile.read(bytes);
  if (pdf.isEncrypted) return { ok: false, reason: "pdf-encrypted" };
  const files = embeddedFiles(pdf);
  const invoice = findInvoice(files);
  const xml = invoice && (await pdf.content(invoice.stream));
  log.debug("Found {count} files in a PDF", {
    count: files.length,
    invoice: invoice?.name ?? null,
    bytes: xml?.length,
  });
  return xml ? { ok: true, xml } : { ok: false, reason: "pdf-without-invoice" };
}

/**
 * Picks the invoice among the files in a PDF.
 *
 * @param files - The files.
 * @returns The file with a name invoices have, otherwise the only XML file, or undefined.
 */
function findInvoice(files: readonly EmbeddedFile[]): EmbeddedFile | undefined {
  for (const name of INVOICE_NAMES) {
    const file = files.find((each) => each.name.toLowerCase() === name);
    if (file) return file;
  }
  const xmlFiles = files.filter(({ name }) => /\.xml$/i.test(name));
  return new Set(xmlFiles.map(({ stream }) => stream.id)).size === 1 ? xmlFiles[0] : undefined;
}

/**
 * Lists the files embedded in a PDF: the ones in its list of attachments, and the ones that
 * belong to the whole document.
 *
 * @param pdf - The PDF.
 * @returns The files. One that is in both lists comes twice.
 */
function embeddedFiles(pdf: PdfFile): EmbeddedFile[] {
  const names = pdf.dictionary(pdf.catalog.get("Names"));
  const specifications = [...treeValues(pdf, names?.get("EmbeddedFiles")), ...pdf.array(pdf.catalog.get("AF"))];
  return specifications.flatMap((specification) => embeddedFile(pdf, pdf.dictionary(specification)) ?? []);
}

/**
 * Lists the values in a tree of names, whose branches are in `Kids` and whose leaves have pairs
 * of a name and a value in `Names`.
 *
 * @param pdf - The PDF.
 * @param root - The root of the tree.
 * @returns The values.
 */
function treeValues(pdf: PdfFile, root: PdfValue | undefined): PdfValue[] {
  const values: PdfValue[] = [];
  const nodes = [pdf.dictionary(root)];
  const seen = new Set<PdfDictionary>();
  for (let node = nodes.pop(); node; node = nodes.pop()) {
    // A damaged file may lead back to where it came from
    if (seen.has(node)) continue;
    seen.add(node);
    values.push(...pdf.array(node.get("Names")).filter((_, index) => index % 2 === 1));
    nodes.push(...pdf.array(node.get("Kids")).flatMap((kid) => pdf.dictionary(kid) ?? []));
  }
  return values;
}

/**
 * Reads the description of an embedded file.
 *
 * @param pdf - The PDF.
 * @param specification - The description.
 * @returns The file, or undefined if none is embedded.
 */
function embeddedFile(pdf: PdfFile, specification: PdfDictionary | undefined): EmbeddedFile | undefined {
  const streams = pdf.dictionary(specification?.get("EF"));
  const stream = ["UF", "F"].map((key) => streams?.get(key)).find((value) => value instanceof PdfReference);
  const name = ["UF", "F"]
    .map((key) => pdf.resolve(specification?.get(key)))
    .find((value) => value instanceof PdfString);
  return stream && name ? { name: decodeText(name.bytes), stream } : undefined;
}

/**
 * Decodes a text string, which is UTF-16 with a byte order mark or in the encoding of PDF, which
 * is like Latin-1.
 *
 * @param bytes - The bytes of the string.
 * @returns The text.
 */
function decodeText(bytes: Uint8Array): string {
  const isUtf16 = bytes[0] === 0xfe && bytes[1] === 0xff;
  return new TextDecoder(isUtf16 ? "utf-16be" : "latin1").decode(bytes);
}
