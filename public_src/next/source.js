const utf8 = new TextEncoder();
const encoder = 'utf8-lines/1';
const ISO_DAY = /^\d{4}-\d\d-\d\d$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
export const limits = Object.freeze({
  documents: 32, characters: 2_000_000, fragments: 20000, fragmentLength: 1200,
  answer: 30000, claimLength: 2000, claims: 64, pairs: 100000, evidence: 32000, quoteCharacters: 8000000, rectangles: 50000
});

export function check(ok, message) {
  if (!ok) throw new TypeError(message);
}

export async function sha256(data) {
  const bytes = typeof data === 'string' ? utf8.encode(data) : data;
  check(globalThis.crypto?.subtle, 'SHA-256 requires HTTPS or localhost');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
}

function isDay(value) {
  return typeof value === 'string' && ISO_DAY.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

export function stringField(value, length, label) {
  check(typeof value === 'string' && value.length <= length && value.trim()
    && !/[\uD800-\uDFFF]/u.test(value) && !value.includes('\0'), 'Invalid ' + label);
  return value;
}

// Retain one source range per normalized UTF-16 unit. This mapping includes
// combining marks, case expansions and collapsed runs of whitespace.
const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' });
export function normalizeWithMap(text) {
  const starts = [], ends = [], parts = [];
  let space = false;
  for (const { segment, index } of segmenter.segment(text)) {
    const value = segment.normalize('NFC').toLowerCase();
    const blank = /^\s+$/u.test(value);
    if (blank && space) {
      ends[ends.length - 1] = index + segment.length;
      continue;
    }
    space = blank;
    const token = blank ? ' ' : value;
    parts.push(token);
    for (let i = 0; i < token.length; i++) {
      starts.push(index);
      ends.push(index + segment.length);
    }
  }
  return { text: parts.join(''), starts, ends };
}

export function normalize(text) {
  return text.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ').trim();
}

function splitAt(text, start, end) {
  let stop = Math.min(start + limits.fragmentLength, end);
  if (stop < end) {
    const range = text.slice(start, stop);
    const boundary = Math.max(range.lastIndexOf('. '), range.lastIndexOf('! '), range.lastIndexOf('? '));
    if (boundary > 600) stop = start + boundary + 1;
    else if (range.lastIndexOf(' ') > 800) stop = start + range.lastIndexOf(' ') + 1;
    if (/[\uD800-\uDBFF]/.test(text[stop - 1])) stop--;
  }
  return stop;
}

function checkSpans(spans, text, totals) {
  check(Array.isArray(spans) && spans.length <= limits.fragments, 'Invalid spans');
  let previous = 0;
  return spans.map(span => {
    const { start, end, page = null, paragraph = null, section = null, rects = [] } = span;
    check(Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
      start >= previous && end > start && end <= text.length, 'Invalid source range');
    previous = end;
    for (const n of [page, paragraph]) check(n === null || (Number.isSafeInteger(n) && n > 0), 'Invalid location');
    if (section !== null) stringField(section, 500, 'section');
    check(Array.isArray(rects) && rects.length <= 256 && (page || !rects.length), 'Invalid geometry');
    check((totals.rectangles += rects.length) <= limits.rectangles, 'Too many rectangles');
    check(!/[\uD800-\uDFFF]/u.test(text.slice(start, end)), 'Invalid span boundary');
    return { start, end, page, paragraph, section, rects: rects.map(({ x, y, width, height }) => {
      check([x,y,width,height].every(Number.isFinite) && x >= 0 && y >= 0 && width > 0 && height > 0
        && x + width <= 1.000001 && y + height <= 1.000001, 'Invalid rectangle');
      return { x, y, width, height };
    }) };
  });
}

function extract(document, spans, fragments) {
  const { id, text } = document;
  let section = null, line = 0, index = 0, si = 0, paragraph = 0, newParagraph = true;
  for (const match of text.matchAll(/[^\r\n]*(?:\r\n|[\n\r]|$)/g)) {
    line++;
    const raw = match[0].replace(/[\n\r]+$/, '');
    const trimmed = raw.trim();
    if (!trimmed) { newParagraph = true; continue; }
    if (newParagraph) paragraph++;
    newParagraph = false;
    const heading = trimmed.match(/^#{1,6}\s+(.+)/u)?.[1];
    if (heading) section = Array.from(heading).slice(0, 200).join('');
    const begin = match.index + raw.length - raw.trimStart().length;
    const limit = begin + trimmed.length;
    for (let start = begin; start < limit;) {
      const end = splitAt(text, start, limit);
      const slice = text.slice(start, end);
      while (spans[si]?.end <= start) si++;
      const span = spans[si]?.start <= start && end <= spans[si].end ? spans[si] : null;
      if (slice.trim()) {
        check(fragments.length < limits.fragments, 'Too many fragments');
        fragments.push({
          id: id + ':' + (++index), documentId: id, version: document.version,
          text: slice, start, end, line, paragraph: span?.paragraph ?? (spans.length ? null : paragraph),
          section: span?.section ?? section, page: span?.page ?? null,
          rects: span && span.start === start && span.end === end ? span.rects : [],
          active: document.active
        });
      }
      start = end;
    }
  }
  document.fragmentCount = index;
}

// Conservatively group copies and all declared ancestors, including common
// ancestors missing from this collection. A component is not proof of origin.
function lineages(documents) {
  const parent = new Map(), hashes = new Map();
  function find(id) {
    if (!parent.has(id)) parent.set(id, id);
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root);
    parent.set(id, root);
    return root;
  }
  function link(a, b) {
    const x = find(a), y = find(b);
    if (x !== y) parent.set(x < y ? y : x, x < y ? x : y);
  }
  for (const doc of documents) {
    for (const id of doc.derivedFrom) link(doc.id, id);
    for (const hash of [doc.sha256, doc.normalizedHash]) {
      if (hashes.has(hash)) link(doc.id, hashes.get(hash));
      else hashes.set(hash, doc.id);
    }
  }
  for (const doc of documents) doc.lineage = find(doc.id);
}

export async function inspectCollection(input, { asOf = null } = {}) {
  check(Array.isArray(input) && input.length > 0 && input.length <= limits.documents, 'Invalid collection size');
  check(asOf === null || isDay(asOf), 'Invalid reference date');
  const ids = new Set(), fragments = [], documents = [], warnings = [];
  let size = 0;
  const totals = { rectangles: 0 };
  // Snapshot caller-owned objects before the first asynchronous digest.
  const entries = input.map(item => {
    check(item && typeof item === 'object', 'Invalid document');
    const { id, name, text, validFrom = null, validTo = null, derivedFrom = [], extractor = encoder } = item;
    check(typeof id === 'string' && ID.test(id) && !ids.has(id), 'Invalid or duplicate document ID');
    ids.add(id);
    stringField(name, 300, 'name');
    stringField(text, limits.characters, 'source text');
    stringField(extractor, 100, 'extractor');
    check((size += text.length) <= limits.characters, 'Collection too large');
    check((validFrom === null || isDay(validFrom)) && (validTo === null || isDay(validTo))
      && !(validFrom && validTo && validFrom >= validTo), 'Invalid validity interval');
    check(Array.isArray(derivedFrom) && derivedFrom.length <= limits.documents
      && derivedFrom.every(d => typeof d === 'string' && ID.test(d) && d !== id), 'Invalid lineage');
    const spans = checkSpans(item.spans ?? [], text, totals);
    const active = !asOf || ((!validFrom || validFrom <= asOf) && (!validTo || asOf < validTo));
    if (!asOf && (validFrom || validTo)) warnings.push(id + ': NO_REFERENCE_DATE');
    if (!active) warnings.push(id + ': OUTSIDE_VALIDITY');
    const notes = item.warnings ?? [];
    check(Array.isArray(notes) && notes.length <= 40, 'Invalid warnings');
    for (const warning of notes) warnings.push(id + ': ' + stringField(warning, 240, 'warning'));
    const fileHash = item.sha256 ?? null;
    check(fileHash === null || (typeof fileHash === 'string' && /^[a-f0-9]{64}$/.test(fileHash)), 'Invalid file hash');
    return { id, name, text, extractor, validFrom, validTo, derivedFrom: [...new Set(derivedFrom)].sort(),
      active, fileHash, spans, extractionWarnings: [...notes] };
  });
  for (const { spans, fileHash, ...doc } of entries) {
    const [textHash, normalizedHash, layoutHash] = await Promise.all([
      sha256(doc.text), sha256(normalize(doc.text)), sha256(JSON.stringify(spans))
    ]);
    const digest = fileHash ?? textHash;
    const version = await sha256(JSON.stringify([digest, textHash, layoutHash, doc.extractor, encoder]));
    const document = { ...doc, spans, version, textHash, normalizedHash, sha256: digest,
      hashScope: fileHash ? 'declared_file_bytes' : 'utf8_text', offsetUnit: 'utf16', layoutHash };
    extract(document, spans, fragments);
    documents.push(document);
  }
  lineages(documents);
  return { documents, fragments, warnings, asOf };
}

export function sourceFragment(collection, fragmentId) {
  const fragment = collection.fragments.find(f => f.id === fragmentId);
  check(fragment, 'Unknown fragment');
  const doc = collection.documents.find(d => d.id === fragment.documentId);
  check(doc && fragment.version === doc.version && fragment.text === doc.text.slice(fragment.start, fragment.end),
    'Source mismatch');
  return { ...fragment, sha256: doc.sha256, textHash: doc.textHash, extractor: doc.extractor,
    offsetUnit: doc.offsetUnit, sourceTrust: 'untrusted_document' };
}
