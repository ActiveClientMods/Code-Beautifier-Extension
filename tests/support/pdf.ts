/**
 * Builds small PDFs with embedded files for the tests.
 *
 * @packageDocumentation
 */
import { deflateSync } from "node:zlib";

/** How a test PDF is written. */
export interface PdfOptions {
  /** Where the files are listed: in the tree of attachments, or as files of the whole document. */
  readonly listedIn?: "Names" | "AF";
  /** Whether the content of the files is packed. */
  readonly isPacked?: boolean;
  /** Whether the length of each file is in an object after it. */
  readonly hasLengthAfter?: boolean;
  /** Whether the objects that are no files are packed into one, as most programs do since PDF 1.5. */
  readonly hasObjectStream?: boolean;
  /** Whether it says it is encrypted. */
  readonly isEncrypted?: boolean;
}

/**
 * Writes a PDF with embedded files and no pages.
 *
 * @param files - The content of each file, by its name.
 * @param options - How it is written.
 * @returns The content of the PDF.
 */
export function pdfWith(
  files: Readonly<Record<string, string | Uint8Array>>,
  options: PdfOptions = {},
): Uint8Array<ArrayBuffer> {
  const { listedIn = "Names", isPacked = false, hasLengthAfter = false, hasObjectStream = false } = options;
  const names = Object.keys(files);
  const objects: string[] = [];
  let pdf = "%PDF-1.7\n";
  const specifications = names.map((_, index) => `${String(10 + index)} 0 R`);
  const list = names.map((name, index) => `(${name}) ${String(specifications[index])}`).join(" ");
  const catalog =
    listedIn === "Names"
      ? `<< /Type /Catalog /Names << /EmbeddedFiles << /Kids [2 0 R] >> >> >>`
      : `<< /Type /Catalog /AF [${specifications.join(" ")}] >>`;
  objects[1] = catalog;
  objects[2] = `<< /Names [${list}] >>`;
  names.forEach((name, index) => {
    const stream = 40 + index;
    objects[10 + index] = `<< /Type /Filespec /F (${name}) /EF << /F ${String(stream)} 0 R >> >>`;
    const content = Buffer.from(files[name] ?? "");
    const data = isPacked ? deflateSync(content) : content;
    const length = hasLengthAfter ? `${String(stream + 30)} 0 R` : String(data.length);
    const filter = isPacked ? " /Filter /FlateDecode" : "";
    pdf += `${String(stream)} 0 obj\n<< /Length ${length}${filter} >>\nstream\n${data.toString("latin1")}\nendstream\nendobj\n`;
    if (hasLengthAfter) pdf += `${String(stream + 30)} 0 obj\n${String(data.length)}\nendobj\n`;
  });
  const entries = Object.entries(objects);
  if (hasObjectStream) {
    let body = "";
    const positions = entries.map(([id, object]) => {
      const position = `${id} ${String(body.length)}`;
      body += `${object} `;
      return position;
    });
    const head = `${positions.join(" ")} `;
    const data = deflateSync(Buffer.from(head + body, "latin1"));
    pdf += `90 0 obj\n<< /Type /ObjStm /N ${String(entries.length)} /First ${String(head.length)} /Filter /FlateDecode /Length ${String(data.length)} >>\nstream\n${data.toString("latin1")}\nendstream\nendobj\n`;
  } else {
    for (const [id, object] of entries) pdf += `${id} 0 obj\n${object}\nendobj\n`;
  }
  pdf += `trailer\n<< /Root 1 0 R${options.isEncrypted ? " /Encrypt 99 0 R" : ""} >>\n%%EOF\n`;
  return Uint8Array.from(Buffer.from(pdf, "latin1"));
}
