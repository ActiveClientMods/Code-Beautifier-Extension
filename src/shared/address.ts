/**
 * Returns the name of what an address leads to: the last part of its path, or the host when the
 * path has none.
 *
 * @param address - The address of a local file or of a response.
 * @returns The name, such as `invoice.xml`, `users` or `api.example.com`.
 */
export function nameOfAddress(address: URL | Location): string {
  const part = address.pathname.split("/").findLast((segment) => segment !== "");
  if (part === undefined) return address.host;
  try {
    return decodeURIComponent(part);
  } catch {
    // A web address may hold a percent sign that encodes nothing
    return part;
  }
}
