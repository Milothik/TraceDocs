import { check } from './source.js';

const MiB = 1024 * 1024;
export const MAX_ARCHIVE = 25 * MiB;

// Fail closed on ZIP64, spanning, invalid records, unreasonable expansion,
// traversal names and duplicates. Never extract paths to the filesystem.
export async function archive(bytes, JSZip) {
  check(bytes.byteLength <= MAX_ARCHIVE && bytes.byteLength >= 22, 'Invalid archive size');
  const view = new DataView(bytes);
  const number = (offset, short = false) => short ? view.getUint16(offset, true) : view.getUint32(offset, true);
  let eocd = view.byteLength - 22;
  const first = Math.max(0, eocd - 65535);
  while (eocd >= first && number(eocd) !== 0x06054b50) eocd--;
  check(eocd >= first && !number(eocd + 4) && eocd + 22 + number(eocd + 20, true) === view.byteLength,
    'Invalid archive directory');
  const count = number(eocd + 10, true);
  let offset = number(eocd + 16), size = 0;
  check(count > 0 && count <= 2000 && count === number(eocd + 8, true)
    && offset + number(eocd + 12) === eocd, 'Unsupported archive directory');
  const used = new Set();
  for (let i = 0; i < count; i++) {
    check(offset + 46 <= eocd && number(offset) === 0x02014b50, 'Invalid entry');
    const packed = number(offset + 20), length = number(offset + 24);
    const nameSize = number(offset + 28, true), location = number(offset + 42);
    size += length;
    check(!(number(offset + 8, true) & 1) && [0, 8].includes(number(offset + 10, true))
      && nameSize > 0 && nameSize <= 1024 && packed <= bytes.byteLength && length <= 24 * MiB
      && size <= 48 * MiB && length <= Math.max(1024 * 64, packed * 300)
      && !used.has(location) && location + 30 + packed <= eocd && number(location) === 0x04034b50,
    'Unsupported archive or expansion limit');
    used.add(location);
    offset += 46 + nameSize + number(offset + 30, true) + number(offset + 32, true);
  }
  check(offset === eocd, 'Invalid directory size');
  const zip = await JSZip.loadAsync(bytes);
  const entries = Object.values(zip.files);
  check(entries.length === count, 'Duplicate paths or missing entries');
  for (const entry of entries) {
    const name = entry.unsafeOriginalName ?? entry.name;
    check(name === entry.name && !/(?:^\/|\\|(^|\/)\.{1,2}(?:\/|$)|[\x00-\x1f]|^[a-z]:)/iu.test(name),
      'Unsafe archive path');
  }
  return zip;
}

export function readEntry(entry, limit) {
  check(entry && !entry.dir && entry._data?.uncompressedSize <= limit, 'Entry exceeds size limit');
  return new Promise((resolve, reject) => {
    const stream = entry.internalStream('uint8array');
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const chunks = [];
    let total = 0, failed = false;
    function fail() {
      failed = true;
      stream.pause();
      reject(new Error('Invalid compressed text or expansion limit'));
    }
    stream.on('data', chunk => {
      if (failed) return;
      total += chunk.byteLength;
      if (total > limit || total > entry._data.uncompressedSize) return fail();
      try { chunks.push(decoder.decode(chunk, { stream: true })); }
      catch { fail(); }
    });
    stream.on('error', fail);
    stream.on('end', () => {
      if (failed) return;
      if (total !== entry._data.uncompressedSize) return fail();
      try { resolve({ text: chunks.join('') + decoder.decode(), size: total }); }
      catch { fail(); }
    });
    stream.resume();
  });
}

export async function docxXML(bytes, JSZip) {
  const zip = await archive(bytes, JSZip);
  const { text } = await readEntry(zip.file('word/document.xml'), 8 * MiB);
  check(!/<!DOCTYPE|<!ENTITY/iu.test(text), 'DTD declarations are not allowed');
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  check(xml.documentElement.localName === 'document' && !xml.querySelector('parsererror'), 'Invalid DOCX');
  return xml;
}
