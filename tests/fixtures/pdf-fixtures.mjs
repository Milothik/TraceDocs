// Minimal, deterministic, synthetic PDF; no third-party document or generator dependency.
// First line of each page is intentionally unique; later lines repeat to test location.
function escapePdf(s) { return s.replace(/[\\()]/g, '\\$&'); }
export const PAGE_LINES = [
  ['PAGE_ONE_FIRST_LINE', 'Shared control phrase', 'Line three', 'Line four', 'Line five', 'Line six', 'Line seven', 'Line eight', 'Line nine', 'PAGE_ONE_LAST_LINE'],
  ['PAGE_TWO_FIRST_LINE', 'Shared control phrase', 'PAGE_TWO_LAST_LINE'],
  ['PAGE_THREE_FIRST_LINE'],
];
export function syntheticPdf(pages = PAGE_LINES) {
  const objects = [null, '<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids = [];
  for (const lines of pages) {
    const pageId = objects.length, contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    // Deliberately use independent text objects, including the first at y=752.
    const contents = lines.map((line, i) => `BT /F1 12 Tf 40 ${752 - 20 * i} Td (${escapePdf(line)}) Tj ET`).join('\n');
    objects.push(`<< /Length ${Buffer.byteLength(contents)} >>\nstream\n${contents}\nendstream`);
  }
  objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i=1;i<objects.length;i++) { offsets[i] = Buffer.byteLength(pdf); pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i=1;i<objects.length;i++) pdf += `${String(offsets[i]).padStart(10,'0')} 00000 n \n`;
  return Buffer.from(pdf + `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}
