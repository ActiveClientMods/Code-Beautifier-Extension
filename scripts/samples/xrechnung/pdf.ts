/**
 * A one-page PDF, which the e-invoice carries as a copy of itself.
 *
 * @packageDocumentation
 */

/**
 * Writes a one-page PDF with lines of text in Helvetica, with a correct cross-reference table.
 *
 * @param lines - The lines, top to bottom. Only Latin-1 characters.
 * @returns The bytes of the file.
 */
export function pdfDocument(lines: readonly string[]): Buffer {
  const escape = (line: string): string => line.replace(/[\\()]/g, (char) => `\\${char}`)
  const content = ["BT", "/F1 10 Tf", "14 TL", "56 800 Td", ...lines.map((line) => `(${escape(line)}) '`), "ET"]
  const stream = content.join("\n")
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ]
  // Latin-1 has one byte per character, so string lengths are the byte offsets the table needs.
  let file = "%PDF-1.4\n"
  const offsets: number[] = []
  objects.forEach((object, index) => {
    offsets.push(file.length)
    file += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = file.length
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) file += `${String(offset).padStart(10, "0")} 00000 n \n`
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(file, "latin1")
}
