import { decodeFile } from "../../formats/core/decode";
import type { Language } from "../../formats/core/language";
import { languageOf, LANGUAGES } from "../../formats/languages";
import { XML } from "../../formats/xml/xml-document";
import { getLog } from "../../log/logging";
import { isPdf, type PdfFailure, readEmbeddedInvoice } from "../../pdf/embedded-invoice";

/** The logger of how the workspace reads files. */
const log = getLog("workspace", "files");

/**
 * A file handle with the permission methods Edge and Chrome add, which a handle kept from an
 * earlier visit needs before it may be read again.
 */
export interface FileHandle extends FileSystemFileHandle {
  queryPermission?(descriptor: { readonly mode: "read" }): Promise<PermissionState>;
  requestPermission?(descriptor: { readonly mode: "read" }): Promise<PermissionState>;
}

/** A file the user picked or dropped: its handle where the browser gives one, otherwise its content. */
export interface PickedFile {
  /** The name of the file, such as `invoice.xml`. */
  readonly name: string;
  /** Lets the file be read again later. Only in Edge and Chrome. */
  readonly handle?: FileHandle;
  /** The content, read when the file was picked. */
  readonly file?: File;
}

/** Why a file could not be read. */
export type ReadFailure = "unreadable" | "needs-permission" | PdfFailure;

/** The text of a file that could be read. Of a PDF, the XML of the invoice embedded in it. */
export interface ReadText {
  /** Tells this result apart from a failure: the file could be read. */
  readonly ok: true;
  /** The text of the file. */
  readonly text: string;
}

/** Why a file could not be read. */
export interface ReadFailed {
  /** Tells this result apart from a success: the file could not be read. */
  readonly ok: false;
  /** Why not. */
  readonly reason: ReadFailure;
}

/** The text of a file, or why it could not be read. Checking `ok` narrows the type to one of them. */
export type ReadResult = ReadText | ReadFailed;

/** The window of Edge and Chrome, which can pick files and keep their handles. */
interface PickerWindow {
  showOpenFilePicker?(options: {
    readonly multiple: boolean;
    readonly types: readonly { readonly description: string; readonly accept: Record<string, readonly string[]> }[];
  }): Promise<FileHandle[]>;
}

/** A dropped item in Edge and Chrome, which gives a handle of the dropped file. */
interface HandleItem {
  getAsFileSystemHandle?(): Promise<FileSystemHandle | null>;
}

const UNREADABLE: ReadResult = { ok: false, reason: "unreadable" };

/** The extension of PDFs, which open in tabs only, to show the invoice embedded in them. */
const PDF_EXTENSION = ".pdf";

/**
 * The file extensions the languages open, with their dots, such as `.xml`.
 *
 * @returns The extensions.
 */
export function openableExtensions(): string[] {
  return LANGUAGES.flatMap((language) => language.extensions.map((extension) => `.${extension}`));
}

/**
 * Tells whether a file is a PDF by its name.
 *
 * @param name - The name of the file.
 * @returns Whether it is.
 */
export function isPdfName(name: string): boolean {
  return name.toLowerCase().endsWith(PDF_EXTENSION);
}

/**
 * Returns the language a tab shows a file in. Of a PDF it shows the invoice, which is XML.
 *
 * @param name - The name of the file.
 * @returns The language, or undefined if a tab can't show such files.
 */
export function tabLanguageOf(name: string): Language | undefined {
  return isPdfName(name) ? XML : languageOf(name);
}

/**
 * Turns the content of a file into the text a tab shows.
 *
 * @param bytes - The content.
 * @returns The text, or why a PDF has none to show.
 */
async function readBytes(bytes: Uint8Array): Promise<ReadResult> {
  if (!isPdf(bytes)) return { ok: true, text: decodeFile(bytes) };
  const invoice = await readEmbeddedInvoice(bytes);
  return invoice.ok ? { ok: true, text: decodeFile(invoice.xml) } : invoice;
}

/**
 * Reads a local file by its address.
 *
 * @remarks
 * Edge and Chrome let the extension's pages read the files its content script runs on. Firefox
 * does not, so there the file is unreadable.
 *
 * @param url - The address, such as `file:///C:/data/invoice.xml`.
 * @param fetchFile - Fetches the file. Replaced in tests.
 * @returns The text of the file, or why it could not be read.
 */
export async function readUrl(url: string, fetchFile: typeof fetch = fetch): Promise<ReadResult> {
  try {
    const response = await fetchFile(url);
    if (!response.ok) {
      log.debug("Could not read {url}: status {status}", { url, status: response.status });
      return UNREADABLE;
    }
    return await readBytes(new Uint8Array(await response.arrayBuffer()));
  } catch (error) {
    // Firefox doesn't let the extension's pages read local files, and a file may be gone
    log.debug("Could not read {url} {error}", { url, error });
    return UNREADABLE;
  }
}

/**
 * Reads a file by its handle, asking for permission first if the browser wants it.
 *
 * @param handle - The handle.
 * @param mayAsk - Whether the browser may ask the user, which it only does right after a click.
 * @returns The text of the file, or why it could not be read.
 */
export async function readHandle(handle: FileHandle, mayAsk: boolean): Promise<ReadResult> {
  try {
    let permission = (await handle.queryPermission?.({ mode: "read" })) ?? "granted";
    if (permission === "prompt" && mayAsk && handle.requestPermission) {
      permission = await handle.requestPermission({ mode: "read" });
    }
    if (permission !== "granted") {
      log.debug("No permission to read {name}: {permission}", { name: handle.name, permission, mayAsk });
      return { ok: false, reason: "needs-permission" };
    }
    return await readBlob(await handle.getFile());
  } catch (error) {
    log.debug("Could not read {name} by its handle {error}", { name: handle.name, error });
    return UNREADABLE;
  }
}

/**
 * Reads the content of a file that was picked or dropped.
 *
 * @param file - The file.
 * @returns The text of the file, or why it could not be read, such as when it changed on disk since.
 */
export async function readBlob(file: Blob): Promise<ReadResult> {
  try {
    return await readBytes(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    log.debug("Could not read a picked file {error}", { error });
    return UNREADABLE;
  }
}

/**
 * Lets the user pick files to open.
 *
 * @remarks
 * Edge and Chrome give handles, so the files can be read again when the workspace opens next
 * time. Other browsers give the content alone. Call it from a click, or the browser refuses.
 *
 * @param description - What the files are called in the picker, such as "XML, YAML and JSON".
 * @returns The files picked, none if the user cancelled.
 */
export async function pickFiles(description: string): Promise<PickedFile[]> {
  const extensions = openableExtensions();
  const picker = window as PickerWindow;
  if (picker.showOpenFilePicker) {
    try {
      const accept = { "text/plain": extensions, "application/pdf": [PDF_EXTENSION] };
      const handles = await picker.showOpenFilePicker({ multiple: true, types: [{ description, accept }] });
      return handles.map((handle) => ({ name: handle.name, handle }));
    } catch {
      return [];
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = [...extensions, PDF_EXTENSION].join(",");
    input.addEventListener("change", () => {
      resolve(Array.from(input.files ?? [], (file) => ({ name: file.name, file })));
    });
    input.addEventListener("cancel", () => {
      resolve([]);
    });
    input.click();
  });
}

/**
 * Returns the files dropped on the page.
 *
 * @remarks
 * The items of a drop can only be read while the drop event runs, so every handle is asked
 * for at once and awaited afterwards.
 *
 * @param data - The data of the drop event.
 * @returns The dropped files, with their handles in Edge and Chrome.
 */
export async function droppedFiles(data: DataTransfer): Promise<PickedFile[]> {
  const items = Array.from(data.items).filter((item) => item.kind === "file");
  const pending = items.map((item) => ({
    file: item.getAsFile(),
    handle: (item as DataTransferItem & HandleItem).getAsFileSystemHandle?.().catch(() => null),
  }));
  const files: PickedFile[] = [];
  for (const { file, handle } of pending) {
    const found = await handle;
    if (found?.kind === "file") files.push({ name: found.name, handle: found as FileHandle });
    else if (file) files.push({ name: file.name, file });
  }
  return files;
}
