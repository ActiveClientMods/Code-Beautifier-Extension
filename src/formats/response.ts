/**
 * Recognises the responses of web servers that the extension can show, by their content type.
 *
 * @remarks
 * It knows only the names of the formats and none of the parsers, so a script that uses it
 * stays small.
 *
 * @packageDocumentation
 */

/** The file extensions a response sent as plain text is recognised by. The languages open the same ones. */
const EXTENSIONS: readonly string[] = ["xml", "yaml", "yml", "json"];

/**
 * The content types of each format, besides those that end in `+json`. Those that end in `+xml`
 * are missing, as browsers download them, except for the pages and pictures among them.
 */
const CONTENT_TYPES: Readonly<Record<string, readonly string[]>> = {
  json: ["application/json", "text/json"],
  xml: ["application/xml", "text/xml"],
  yaml: ["application/yaml", "application/x-yaml", "text/yaml", "text/x-yaml"],
};

/**
 * Tells which format a page is, when a web server sent it as data.
 *
 * @param contentType - The page's content type, such as `application/problem+json`.
 * @param address - The page's address.
 * @returns The file extension of the format, such as `json`, or undefined for web pages, for
 *   everything else the extension doesn't show, and for local files.
 */
export function formatOfResponse(contentType: string, address: URL | Location): string | undefined {
  if (address.protocol !== "http:" && address.protocol !== "https:") return undefined;
  const type = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (type === "text/plain") {
    const extension = /\.([^./]+)$/.exec(address.pathname)?.[1]?.toLowerCase();
    return EXTENSIONS.find((known) => known === extension);
  }
  if (type.endsWith("+json")) return "json";
  return Object.keys(CONTENT_TYPES).find((format) => CONTENT_TYPES[format]?.includes(type));
}
