/**
 * Générateur PDF minimal sans dépendance externe (PDF 1.4, Helvetica, A4).
 * Suffisant pour un export tabulaire lisible : aucun PDF tiers n'était disponible
 * hors ligne et aucune donnée n'est envoyée à un service externe.
 */

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function buildSimplePdf(title: string, lines: string[]): Buffer {
  const width = 595;
  const height = 842;
  const margin = 48;
  const lineHeight = 16;
  const maxLines = Math.floor((height - margin * 2 - 60) / lineHeight);

  const pages: string[][] = [];
  for (let i = 0; i < lines.length || pages.length === 0; i += maxLines) {
    pages.push(lines.slice(i, i + maxLines));
  }

  const objects: string[] = [];
  const addObject = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObject(""); // 1 : remplacé après
  const pagesId = addObject(""); // 2 : remplacé après
  const fontId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");

  const pageIds: number[] = [];
  for (const pageLines of pages) {
    const content = [
      "BT",
      `/F1 14 Tf`,
      `1 0 0 1 ${margin} ${height - margin} Tm`,
      `(${escapePdfText(title)}) Tj`,
      `/F1 9 Tf`,
      ...pageLines.map((line, idx) => {
        const y = height - margin - 34 - idx * lineHeight;
        return `1 0 0 1 ${margin} ${y} Tm (${escapePdfText(line.slice(0, 105))}) Tj`;
      }),
      "ET",
    ].join("\n");
    const contentId = addObject(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`);
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
