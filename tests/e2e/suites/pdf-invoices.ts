/**
 * PDFs with an e-invoice in tabs: dropping and picking them, a restart, and PDFs without one.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { ACTION } from "../../../src/view/actions.ts";
import { pdfWith } from "../../support/pdf.ts";
import { clickAction, SELECTOR, waitForStored, waitUntil } from "../page.ts";
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { forgetStored, isFirefox, openPage, reloadWorkspace, shownFile, waitForShownFile } from "./extension-pages.ts";

/**
 * Opens the workspace and checks how it shows PDFs.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testPdfInvoices(browser: Browser, report: Report): Promise<void> {
  const name = "pdf invoices";
  console.log(name);
  const opened = await openPage(browser, "workspace.html", "the workspace");
  if (!opened) return;
  const { page, errors } = opened;
  const check = report.checksOf(name);
  // The workspace stores its tabs once it has read the stored ones, and takes files from then on
  await waitForStored(page, "workspace", { tabs: [] });

  await dropFile(page, "zugferd-invoice.pdf", fs.readFileSync(path.join(SAMPLES_DIR, "zugferd-invoice.pdf")));
  await waitForShownFile(page, "zugferd-invoice.pdf");
  await checkInvoice(page, check, "a dropped PDF shows the invoice in it", "zugferd-invoice.pdf", "RE-2026-04471");
  await page.screenshot({ path: path.join(OUT_DIR, "pdf-invoice.png") });

  await dropFile(page, "photo.pdf", pdfWith({ "photo.png": "png" }));
  await checkProblem(page, check, "a PDF without an invoice says so", "photo.pdf has no e-invoice in it");
  await dropFile(page, "secret.pdf", pdfWith({ "factur-x.xml": "<Invoice/>" }, { isEncrypted: true }));
  await checkProblem(page, check, "an encrypted PDF says so", "secret.pdf is encrypted");

  // Firefox gives no handles, so there a picked file is read once, as a dropped one
  if (!(await isFirefox(browser))) await checkPicking(page, check);

  check("no script errors", errors.length === 0, errors.join(" | "));
  await forgetStored(page, ["workspace"]);
  await page.close();
}

/**
 * Checks that a picked PDF, packed as most programs do, shows its invoice, also after a restart.
 *
 * @remarks
 * The browser's own dialog can't be used in a test. A handle from the page's private file system
 * takes the place of the picked one. It can be stored and read again just the same.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkPicking(page: Page, check: Check): Promise<void> {
  const pdf = pdfWith({ "factur-x.xml": "<Invoice><ID>P-7</ID></Invoice>" }, { isPacked: true, hasObjectStream: true });
  await page.evaluate(async (content) => {
    const folder = await navigator.storage.getDirectory();
    const handle = await folder.getFileHandle("picked.pdf", { create: true });
    const file = await handle.createWritable();
    await file.write(Uint8Array.from(atob(content), (char) => char.charCodeAt(0)));
    await file.close();
    Object.assign(window, { showOpenFilePicker: () => Promise.resolve([handle]) });
  }, Buffer.from(pdf).toString("base64"));
  await clickAction(page, ACTION.openFiles);
  await waitForShownFile(page, "picked.pdf");
  await checkInvoice(page, check, "a picked PDF shows the invoice in it", "picked.pdf", "P-7");
  await waitForStored(page, "workspace", { tabs: [{ name: "picked.pdf" }] });

  await reloadWorkspace(page);
  await waitForShownFile(page, "picked.pdf");
  await checkInvoice(page, check, "a restart brings the tab of a PDF back", "picked.pdf", "P-7");
  await page.evaluate(async () => {
    await (await navigator.storage.getDirectory()).removeEntry("picked.pdf");
  });
}

/**
 * Drops a file on the page.
 *
 * @param page - The workspace.
 * @param name - The name of the file.
 * @param content - Its content.
 */
async function dropFile(page: Page, name: string, content: Uint8Array): Promise<void> {
  await page.evaluate(
    (name, content) => {
      const data = new DataTransfer();
      const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0));
      data.items.add(new File([bytes], name, { type: "application/pdf" }));
      document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }));
    },
    name,
    Buffer.from(content).toString("base64"),
  );
}

/**
 * Checks that the tab in front shows the invoice of a PDF, with the note that says so.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 * @param what - What is checked.
 * @param file - The name of the PDF.
 * @param number - The number of the invoice.
 */
async function checkInvoice(page: Page, check: Check, what: string, file: string, number: string): Promise<void> {
  const view = `${SELECTOR.view}:not([hidden])`;
  const shown = await page.evaluate(
    (tree, note) => ({
      text: document.querySelector(tree)?.textContent ?? "",
      note: document.querySelector(note)?.textContent ?? "",
    }),
    `${view} ${SELECTOR.tree}`,
    `${view} ${SELECTOR.fileNote}`,
  );
  check(what, (await shownFile(page)) === file && shown.text.includes(number), shown.text.slice(0, 100));
  check(`${what}, with a note`, shown.note.includes("embedded in the PDF"), shown.note);
}

/**
 * Checks that the tab in front says why its PDF can't be shown.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 * @param what - What is checked.
 * @param title - The title it should have.
 */
async function checkProblem(page: Page, check: Check, what: string, title: string): Promise<void> {
  const heading = `${SELECTOR.tabMessage}:not([hidden]) h2`;
  await waitUntil(page, (selector, title) => document.querySelector(selector)?.textContent === title, heading, title);
  const shown = await page.$eval(heading, (element) => element.textContent).catch(() => "");
  check(what, shown === title, shown);
}
