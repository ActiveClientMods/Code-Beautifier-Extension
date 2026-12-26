/**
 * Writes the samples that are awkward to write by hand: files in other encodings, deep
 * nesting, the large catalogue, the large e-invoice, the PDF with an e-invoice and the empty file.
 *
 * @remarks
 * Each sample is made in its own module under `samples/`. Random content comes from seeded
 * generators, so every run writes the same bytes. Money is counted in whole cents, so the
 * totals of the e-invoice add up exactly. Run it with `bun run samples`, or with
 * `bun scripts/generate-samples.ts <folder>` to write elsewhere.
 *
 * @packageDocumentation
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { largeCatalogSample } from "./samples/catalog";
import { deepNestingSample } from "./samples/deep-nesting";
import { latin1Sample, utf16Sample } from "./samples/encodings";
import { zugferdPdfSample } from "./samples/xrechnung/zugferd-pdf";
import { xrechnungSample } from "./samples/xrechnung/xrechnung";

const OUT_DIR = process.argv[2] ?? "samples";

const samples: Record<string, string | Uint8Array> = {
  "encoding-latin1.xml": latin1Sample(),
  "encoding-utf16-bom.xml": utf16Sample(),
  "deep-nesting.xml": deepNestingSample(),
  "large-catalog.xml": largeCatalogSample(),
  "einvoice-xrechnung-ubl-large.xml": xrechnungSample(),
  "zugferd-invoice.pdf": zugferdPdfSample(),
  "limitation-empty.xml": "",
};
mkdirSync(OUT_DIR, { recursive: true });
for (const [name, content] of Object.entries(samples)) {
  await Bun.write(path.join(OUT_DIR, name), content);
  console.log(path.join(OUT_DIR, name));
}
