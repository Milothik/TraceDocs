import { archive, MAX_ARCHIVE, readEntry } from './next/archive.js';
export const sourceExts=new Set(['py','js','mjs','ts','html','css','json','yml','yaml','toml','ini','sh','xml','sql','csv','txt','md']);
export function textBlocks(text,ext){if(ext==='json')return jsonBlocks(text);const blocks=[];for(const [i,raw] of text.split(/\r?\n/).entries()){const line=raw.trim();if(!line)continue;let heading=null;if(ext==='md')heading=line.match(/^#{1,6}\s+(.+)/)?.[1];else if(ext==='py')heading=line.match(/^(?:async\s+)?(?:def|class)\s+[\w$]+/)?.[0];else if(['js','mjs','ts'].includes(ext))heading=line.match(/^(?:export\s+)?(?:async\s+)?(?:function|class)\s+[\w$]+|^(?:export\s+)?(?:const|let)\s+[\w$]+/)?.[0];else if(ext==='html')heading=line.match(/^<h[1-6][^>]*>(.*?)<\/h[1-6]>/i)?.[1];else heading=line.match(/^(?:\d+(?:\.\d+)*\s+)?(?:ABSTRACT|INTRODUCTION|METHODS?|RESULTS?|DISCUSSION|CONCLUSIONS?|REFERENCES|RESUMEN|INTRODUCCIÓN|MÉTODOS?|RESULTADOS?|CONCLUSIONES)\s*$/i)?.[0];blocks.push(...splitBlock({heading, text:line, location:'line '+(i+1)},2600))}return blocks}

// Keep source coordinates across continuation blocks and never split a surrogate pair.
export function splitBlock(block, limit = 3500) {
  if (block.text.length <= limit) return [block];
  const parts = [];
  for (let start = 0; start < block.text.length;) {
    let end = Math.min(start + limit, block.text.length);
    if (end < block.text.length && /[\uD800-\uDBFF]/.test(block.text[end - 1])) end--;
    parts.push({ ...block, text: block.text.slice(start, end), location: `${block.location} · part ${parts.length + 1}` });
    start = end;
  }
  return parts;
}

export function jsonBlocks(text) {
  const data = JSON.parse(text), blocks = [];
  if (!data || typeof data !== 'object') {
    return splitBlock({ text: JSON.stringify(data), location: 'JSON root' }, 2600);
  }
  const metadata = Object.create(null);
  const collections = Array.isArray(data) ? [['', data]] : Object.entries(data);
  for (const [key, value] of collections) {
    if (!Array.isArray(value) || !value.length || !value.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
      metadata[key] = value;
      continue;
    }
    const pointer = Array.isArray(data) ? '' : '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
    for (const [i, row] of value.entries()) {
      const identity = row.id_key ?? row.codigo ?? row.id ?? row.relacion ?? row.etiqueta ?? row.predicado ?? `record ${i+1}`;
      const fields = Object.entries(row).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
      blocks.push(...splitBlock({
        heading: `${key || 'records'} / ${identity}`,
        text: fields.join(' · ') || '{}',
        location: `JSON pointer ${pointer}/${i}`
      }, 2600));
    }
  }
  if (!Array.isArray(data) || !blocks.length) {
    blocks.push(...splitBlock({ heading: 'JSON document metadata',
      text: JSON.stringify(Array.isArray(data) ? data : metadata), location: 'JSON metadata' }, 2500));
  }
  return blocks;
}
export async function projectZipBlocks(file, JSZip) {
  if (file.size > MAX_ARCHIVE) throw Error('ZIP file limit: 25 MiB');
  const zip = await archive(await file.arrayBuffer(), JSZip);
  const entries = Object.values(zip.files).filter(entry => {
    if (entry.dir) return false;
    const name = entry.name.toLowerCase(), parts = name.split('/');
    if (parts.some(p => ['.git','.venv','venv','node_modules','__pycache__','.pytest_cache','dist','build','target'].includes(p))) return false;
    if (/(^|\/)\.env(?:\.|$)|secret|credential|password|token|private[_-]?key|\.(?:pem|key|p12|pfx)$/.test(name)) return false;
    return sourceExts.has(name.split('.').pop());
  }).sort((a,b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1);
  if (entries.length > 350) throw Error('Too many supported files in ZIP');
  const blocks = [];
  let total = 0, count = 0;
  for (const entry of entries) {
    const { text, size } = await readEntry(entry, Math.min(8 * 1024 * 1024, 16 * 1024 * 1024 - total));
    total += size;
    const ext = entry.name.split('.').pop().toLowerCase();
    let fileBlocks;
    try { fileBlocks = textBlocks(text, ext); }
    catch { fileBlocks = textBlocks(text,'txt'); }
    if (!fileBlocks.length) continue;
    if (fileBlocks.length + blocks.length > 20000) throw Error('Too many project blocks');
    for (const b of fileBlocks) blocks.push({ ...b,
      heading: b.heading ? entry.name + ' / ' + b.heading : entry.name,
      location: entry.name + ' · ' + (b.location || 'text')
    });
    count++;
  }
  if (!blocks.length) throw Error('The ZIP contains no supported text or source files');
  return { blocks, files: count, bytes: total };
}
