// Fixed Latin-1 demo only. Never pass user content to this PDF writer.
export function sop(locale) {
  const es=locale==='es';
  const claims=es?[
    'Los inspectores revisan 12 piezas por lote.',
    'El supervisor firma el registro.',
    'Se conservan los registros durante 90 días.',
    'Se permiten controles remotos.'
  ]:[
    'Inspectors check 12 parts per batch.',
    'The supervisor signs the log.',
    'Records are retained for 90 days.',
    'Remote checks are allowed.'
  ];
  const beforeDate='2026-03-01',afterDate='2026-09-01';
  function revision(current){
    const rev=current?'B':'A';
    const rows=[...claims];
    if(current){
      rows[0]=rows[0].replace('12','20');
      rows.splice(2,1);
      rows.push(es?'Se excluyen los lotes de prueba.':'Trial batches are excluded.');
    }
    const header='SOP-17   /   '+rev+'      '+(current?afterDate:beforeDate);
    const pages=[[header,es?'Inspección de recepción':'Incoming inspection',
      es?'Ejemplo ficticio   /   Calidad':'Fictional procedure   /   Quality',
      'CL-04   /   '+(es?'Lista de control':'Inspection checklist')],
      [header,es?'02    Control de lotes':'02    Batch controls',...rows]];
    return new File([syntheticPdf(pages)],'SOP-17-'+rev+'.pdf',{type:'application/pdf'});
  }
  return {before:revision(false),after:revision(true),claims,beforeDate,afterDate};
}
function escapePdf(s) { return s.replace(/[\\()]/g, '\\$&'); }
function syntheticPdf(pages) {
  const objects = [null, '<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  const kids = [];
  for (const lines of pages) {
    const pageId = objects.length, contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    // Deliberately use independent text objects, including the first at y=752.
    const contents = lines.map((line, i) => `BT /F1 ${i===1?19:13} Tf 40 ${752 - 38 * i} Td (${escapePdf(line)}) Tj ET`).join('\n');
    objects.push(`<< /Length ${contents.length} >>\nstream\n${contents}\nendstream`);
  }
  objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i=1;i<objects.length;i++) { offsets[i] = pdf.length; pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i=1;i<objects.length;i++) pdf += `${String(offsets[i]).padStart(10,'0')} 00000 n \n`;
  const output=(pdf + `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Uint8Array.from(output,c=>c.charCodeAt(0));
}
