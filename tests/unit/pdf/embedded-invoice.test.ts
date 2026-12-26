import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { isPdf, readEmbeddedInvoice } from "../../../src/pdf/embedded-invoice.ts";
import { pdfWith } from "../../support/pdf.ts";

const INVOICE = "<Invoice>Übung</Invoice>";

/**
 * Reads the invoice in a PDF.
 *
 * @param pdf - The content of the PDF.
 * @returns The XML, or why there is none.
 */
async function invoiceIn(pdf: Uint8Array): Promise<string> {
  const result = await readEmbeddedInvoice(pdf);
  return result.ok ? new TextDecoder().decode(result.xml) : result.reason;
}

/**
 * Puts a text at the end of a PDF, as saving a change does.
 *
 * @param pdf - The PDF.
 * @param text - The text.
 * @returns The changed PDF.
 */
function append(pdf: Uint8Array, text: string): Uint8Array {
  return Buffer.concat([pdf, Buffer.from(text, "latin1")]);
}

describe("isPdf", () => {
  test("knows a PDF by its start", () => {
    expect(isPdf(pdfWith({}))).toBe(true);
    for (const text of ["", "%PD", "<a>%PDF-1.7</a>"]) expect(isPdf(new TextEncoder().encode(text))).toBe(false);
  });
});

describe("readEmbeddedInvoice", () => {
  test("reads the invoice, however the PDF is written", async () => {
    for (const listedIn of ["Names", "AF"] as const) {
      for (const isPacked of [false, true]) {
        for (const hasLengthAfter of [false, true]) {
          for (const hasObjectStream of [false, true]) {
            const pdf = pdfWith({ "factur-x.xml": INVOICE }, { listedIn, isPacked, hasLengthAfter, hasObjectStream });
            expect(await invoiceIn(pdf)).toBe(INVOICE);
          }
        }
      }
    }
  });

  test("picks the file with a name invoices have", async () => {
    const files = { "a.xml": "<a/>", "ZUGFeRD-invoice.xml": INVOICE, "z.xml": "<z/>", "terms.pdf": "%PDF-1.4" };
    expect(await invoiceIn(pdfWith(files))).toBe(INVOICE);
    expect(await invoiceIn(pdfWith({ "xrechnung.xml": "<x/>", "Factur-X.xml": INVOICE }))).toBe(INVOICE);
  });

  test("picks another XML file only when there is just one", async () => {
    expect(await invoiceIn(pdfWith({ "order.XML": INVOICE, "photo.png": "png" }))).toBe(INVOICE);
    expect(await invoiceIn(pdfWith({ "a.xml": "<a/>", "b.xml": "<b/>" }))).toBe("pdf-without-invoice");
  });

  test("says when there is no invoice", async () => {
    expect(await invoiceIn(pdfWith({}))).toBe("pdf-without-invoice");
    expect(await invoiceIn(pdfWith({ "photo.png": "png" }))).toBe("pdf-without-invoice");
    expect(await invoiceIn(new TextEncoder().encode("%PDF-1.7\nnothing << of [ this (is"))).toBe("pdf-without-invoice");
  });

  test("says when the PDF is encrypted", async () => {
    for (const hasObjectStream of [false, true]) {
      const pdf = pdfWith({ "factur-x.xml": INVOICE }, { isEncrypted: true, hasObjectStream });
      expect(await invoiceIn(pdf)).toBe("pdf-encrypted");
    }
  });

  test("goes by the last change of the PDF", async () => {
    const pdf = pdfWith({ "factur-x.xml": "<old/>" }, { isPacked: true, hasObjectStream: true });
    const replaced = `40 0 obj\n<< /Length 6 >>\nstream\n<new/>\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`;
    expect(await invoiceIn(append(pdf, replaced))).toBe("<new/>");
    const deleted = "1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";
    expect(await invoiceIn(append(pdf, deleted))).toBe("pdf-without-invoice");
  });

  test("doesn't take the files of an attached PDF for its own", async () => {
    const inner = pdfWith({ "factur-x.xml": "<inner/>" }, { hasLengthAfter: true });
    const files = { "factur-x.xml": INVOICE, "terms.pdf": inner };
    for (const hasLengthAfter of [false, true]) {
      expect(await invoiceIn(pdfWith(files, { hasLengthAfter }))).toBe(INVOICE);
    }
  });

  test("reads a stream whose length is wrong or missing", async () => {
    const text = Buffer.from(pdfWith({ "factur-x.xml": INVOICE })).toString("latin1");
    for (const length of ["/Length 3", "/Length 9999", "/Length 77 0 R", ""]) {
      expect(await invoiceIn(Buffer.from(text.replace(/\/Length \d+/, length), "latin1"))).toBe(INVOICE);
    }
  });

  test("ends when lists lead back to themselves", async () => {
    const pdf = `%PDF-1.7
1 0 obj << /Names << /EmbeddedFiles 2 0 R >> /AF 3 0 R >> endobj
2 0 obj << /Kids [2 0 R] >> endobj
3 0 obj 3 0 R endobj
trailer << /Root 1 0 R >>`;
    expect(await invoiceIn(new TextEncoder().encode(pdf))).toBe("pdf-without-invoice");
  });

  test("reads several PDFs at the same time", async () => {
    const texts = [3000, 0, 9000].map((length) => `<Invoice>${"x".repeat(length)}</Invoice>`);
    const pdfs = texts.map((text) => {
      // The invoice comes after the packed objects, whose unpacking lets the other PDFs be read
      const pdf = pdfWith({ "factur-x.xml": text.replace("Invoice", "Old") }, { hasObjectStream: true });
      return append(pdf, `40 0 obj\n<< /Length ${String(text.length)} >>\nstream\n${text}\nendstream\nendobj\n`);
    });
    expect(await Promise.all(pdfs.map(invoiceIn))).toEqual(texts);
  });

  test("gives up quickly on a damaged PDF", async () => {
    const started = performance.now();
    for (const object of ["1 0 obj (", "1 0 obj <<", "1 0 obj [", "1 0 obj <</Length 1>>stream\n"]) {
      const pdf = new TextEncoder().encode(`%PDF-1.7\n${object.repeat(20_000)}`);
      expect(await invoiceIn(pdf)).toBe("pdf-without-invoice");
    }
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test("finds the invoice in the sample", async () => {
    const xml = readFileSync("samples/zugferd-en16931.xml", "utf8");
    expect(await invoiceIn(readFileSync("samples/zugferd-invoice.pdf"))).toBe(xml);
  });
});
