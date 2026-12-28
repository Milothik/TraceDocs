import * as pdfjsLib from './vendor/pdf.min.js?v=6.5.438';

// TraceDocs uses the display/text API only. No PDF viewer, annotation layer or
// PDFScriptingManager is instantiated: document JavaScript is never executed.
// enableScripting is a viewer-level option, not a getDocument option in v6.
// XFA is explicitly disabled; CSP independently forbids inline script/eval.
export const PDF_IMPORT_POLICY = Object.freeze({ enableScripting: false, enableXfa: false });
export const PDFJS_VERSION = pdfjsLib.version;
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.js?v=6.5.438', import.meta.url).href;

// Line numbers describe nonempty lines in the extracted content stream, not
// printed page line numbers. Keep the first line and preserve page boundaries.
export function extractedLines(items) {
  const lines = [];
  let line = '', lastY = null;
  const flush = () => { if (line.trim()) lines.push(line.trim()); line = ''; lastY = null; };
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const text = item.str.trim();
    const y = Number.isFinite(item.transform?.[5]) ? Math.round(item.transform[5]) : lastY;
    if (text) {
      if (lastY !== null && y !== null && Math.abs(lastY - y) > 3) flush();
      line += (line ? ' ' : '') + text;
      lastY = y;
    }
    if (item.hasEOL) flush();
  }
  flush();
  return lines;
}

export async function pdfBlocks(file) {
  // Use only documented v6 display API flags, never invoke PDF JS actions.
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    enableXfa: PDF_IMPORT_POLICY.enableXfa, useWasm: false, maxImageSize: 16000000,
  });
  const blocks = [];
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 500) throw Error('PDF exceeds 500 pages');
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const lines = extractedLines((await page.getTextContent()).items);
      page.cleanup();
      let chunk = [], start = 1;
      const flush = () => {
        if (!chunk.length) return;
        blocks.push({ text: chunk.join(' '), location: `PDF page ${p} · lines ${start}–${start + chunk.length - 1}` });
        start += chunk.length; chunk = [];
      };
      for (const text of lines) {
        if (chunk.length && (chunk.length >= 8 || chunk.join(' ').length + text.length + 1 > 900)) flush();
        chunk.push(text);
      }
      flush();
    }
    return blocks;
  } finally {
    // v6 removed PDFDocumentProxy.destroy; the loading task owns cleanup.
    await task.destroy();
  }
}
