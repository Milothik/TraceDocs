import { sha256, check, limits, stringField } from './source.js';
import { MAX_ARCHIVE, docxXML } from './archive.js';

const types = new Set('txt md csv json js mjs ts html py java rb rs go c cpp h sql xml css toml sh yaml yml ini'.split(' '));
const PDF_VERSION = '6.5.438';
const MAX_PAGES = 500;

function collector() {
  const spans = [], lines = [];
  let size = 0;
  return {
    add(text, metadata) {
      if (!text.trim()) return;
      const start = size, end = start + text.length;
      check(end <= limits.characters && spans.length < limits.fragments, 'Too much extracted text');
      spans.push({ ...metadata, start, end });
      lines.push(text);
      size = end + 1;
    },
    finish() { return { text: lines.join('\n'), spans }; }
  };
}

async function word(buffer) {
  if (!globalThis.JSZip) await import('../vendor/jszip.min.js');
  const xml = await docxXML(buffer, globalThis.JSZip);
  const output = collector();
  let section = null, paragraph = 0;
  for (const p of xml.getElementsByTagNameNS('*', 'p')) {
    paragraph++;
    // Paragraphs in tables are retained. Fields, deletions and nested text
    // boxes are not flattened into their parent a second time.
    const tokens = [];
    for (const t of p.getElementsByTagNameNS('*', '*')) {
      if (!['t', 'tab', 'br', 'cr'].includes(t.localName)) continue;
      let ancestor = t.parentNode;
      while (ancestor !== p && !['p', 'del'].includes(ancestor.localName)) ancestor = ancestor.parentNode;
      if (ancestor !== p) continue;
      tokens.push(t.localName === 't' ? t.textContent : t.localName === 'tab' ? '\t' : '\n');
    }
    const text = tokens.join('');
    const style = p.getElementsByTagNameNS('*', 'pStyle')[0];
    if (text.trim() && style && /heading|t[ií]tulo|title/i.test(style.getAttribute('w:val') ?? style.getAttribute('val') ?? ''))
      section = Array.from(text.trim()).slice(0, 200).join('');
    for (const line of text.split(/\r\n?|\n/u)) output.add(line, { paragraph, section });
  }
  return { ...output.finish(), extractor: 'docx-body/1+jszip-3.10.2', warnings: ['DOCX_MAIN_BODY_ONLY'] };
}

async function withPDF(buffer, signal, action) {
  check(buffer.byteLength <= MAX_ARCHIVE && new TextDecoder().decode(buffer.slice(0, 5)) === '%PDF-', 'Invalid PDF');
  const pdfjs = await import('../vendor/pdf.min.js');
  check(pdfjs.version === PDF_VERSION, 'Unexpected PDF.js version');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.js', import.meta.url).href;
  signal?.throwIfAborted();
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), enableXfa: false,
    useWasm: false, maxImageSize: 16000000, stopAtErrors: true, useWorkerFetch: false });
  const stop = () => { void task.destroy(); };
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const pdf = await task.promise;
    check(pdf.numPages <= MAX_PAGES, 'Too many PDF pages');
    return await action(pdf, pdfjs);
  } finally {
    signal?.removeEventListener('abort', stop);
    await task.destroy();
  }
}

// Only horizontal, left-to-right runs on unrotated pages are placed. A box
// represents a complete text run, not the exact outline of individual glyphs.
function rectangle(item, page, style, pdfjs) {
  if (page.rotation !== 0 || item.dir !== 'ltr' || style?.vertical) return null;
  const [a,b,c,d,x,y] = pdfjs.Util.transform(page.transform, item.transform);
  if (!(a > 0 && d < 0 && Math.abs(b) < 1e-5 && Math.abs(c) < 1e-5)) return null;
  const ascent = style?.ascent, descent = style?.descent;
  if (!Number.isFinite(ascent) || !Number.isFinite(descent)) return null;
  const left = x / page.width, top = (y + d * ascent) / page.height;
  const width = item.width * page.scale / page.width, height = -d * (ascent - descent) / page.height;
  // Font ascent may cross a page boundary even for a visible first line.
  // Intersect measured geometry with the viewport, never a guessed margin.
  const x0 = Math.max(0, left), y0 = Math.max(0, top);
  const x1 = Math.min(1, left + width), y1 = Math.min(1, top + height);
  if (!(x1 > x0 && y1 > y0)) return null;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

function readPDF(buffer, signal) {
  return withPDF(buffer, signal, async (pdf, pdfjs) => {
    const output = collector();
    const warnings = new Set(['PDF_TEXT_LAYER_ONLY']);
    for (let page = 1; page <= pdf.numPages; page++) {
      signal?.throwIfAborted();
      const p = await pdf.getPage(page);
      const viewport = p.getViewport({ scale: 1 });
      const { items, styles } = await p.getTextContent({ disableNormalization: true });
      let text = '', boxes = [], previous = null, hasText = false;
      function flush() {
        if (text.trim()) {
          hasText = true;
          const all = boxes.length <= 256 && boxes.every(Boolean);
          if (!all) warnings.add('PDF_GEOMETRY_WITHHELD');
          output.add(text.trim(), { page, rects: all ? boxes : [] });
        }
        text = ''; boxes = []; previous = null;
      }
      for (const item of items) {
        if (item.str?.trim()) {
          if (previous && Math.abs(previous.transform[5] - item.transform[5]) > 2) flush();
          if (previous && item.transform[4] - previous.transform[4] - previous.width > .5) text += ' ';
          text += item.str;
          check(text.length <= limits.characters, 'Too much PDF text');
          boxes.push(rectangle(item, viewport, styles[item.fontName], pdfjs));
          previous = item;
        } else if (item.str && text) text += item.str;
        if (item.hasEOL) flush();
      }
      flush();
      if (!hasText) warnings.add('PDF_PAGE_WITHOUT_TEXT');
      p.cleanup();
    }
    return { ...output.finish(), warnings: [...warnings], extractor: 'pdfjs-legacy-' + PDF_VERSION + '/text-runs-1' };
  });
}

export async function readDocument(file, { signal } = {}) {
  const name = stringField(file?.name, 300, 'filename');
  const ext = name.split('.').at(-1).toLowerCase();
  check(file.size > 0 && file.size <= MAX_ARCHIVE && (types.has(ext) || ['pdf','docx'].includes(ext)), 'Unsupported file');
  signal?.throwIfAborted();
  const buffer = await file.arrayBuffer();
  check(buffer.byteLength === file.size, 'File size mismatch');
  const hash = await sha256(buffer);
  let result;
  if (ext === 'pdf') result = await readPDF(buffer, signal);
  else if (ext === 'docx') result = await word(buffer);
  else {
    check(buffer.byteLength <= limits.characters * 4, 'Text exceeds file limit');
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buffer);
    result = { text, extractor: 'utf8-lines/1' };
  }
  signal?.throwIfAborted();
  stringField(result.text, limits.characters, 'extracted text');
  return { id: 'd' + hash.slice(0, 12), name, sha256: hash, ...result };
}

export async function renderPage(file, page, canvas, { signal } = {}) {
  check(file?.size <= MAX_ARCHIVE && Number.isInteger(page) && page >= 1, 'Invalid PDF page');
  await withPDF(await file.arrayBuffer(), signal, async pdf => {
    const p = await pdf.getPage(page);
    const viewport = p.getViewport({ scale: 1200 / p.getViewport({ scale: 1 }).width });
    check(viewport.height > 0 && viewport.height <= 6000, 'Unsupported page dimensions');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await p.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  });
}
