// UI state stores pointers into one immutable audit. A new run replaces it
// wholesale so stale citations, graph links and PDF files cannot cross runs.
export function workspace(input, report, { files = new Map(), sample = false } = {}) {
  const sources = new Map(report.documents.map(source => [source.id, source]));
  const fragments = new Map(report.fragments.map(fragment => [fragment.id, fragment]));
  const view = {
    input, report, files, sample, sources, fragments,
    tab: 'source', mobileClaims: true, claimIndex: 0, filter: '', fragment: null,
    docId: input.documents[0]?.id, offset: 0, original: false,
    left: input.documents[0]?.id, right: input.documents[1]?.id, changesOnly: false,
    get claim() { return report.claims[this.claimIndex]; },
    get doc() { return sources.get(this.docId); },
    link: null,
    select(index) {
      this.claimIndex = index;
      this.goTo(this.claim?.evidence[0]?.fragmentId);
    },
    goTo(fragmentId, link) {
      this.link = link ?? this.claim?.evidence.find(item => item.fragmentId === fragmentId) ?? null;
      this.fragment = fragments.get(fragmentId);
      this.docId = this.fragment?.documentId ?? this.docId;
      this.offset = this.link?.start ?? this.fragment?.start ?? 0;
      this.original = false;
    },
  };
  view.select(0);
  return view;
}

// Offsets always refer to the unmodified extracted text in JS UTF-16 units.
export function exactSelection(view) {
  const { link, doc, fragment } = view;
  if (!fragment || fragment.documentId !== doc.id) return;
  const { start, end } = link || fragment;
  const quote = link?.quote ?? fragment.text;
  if (!Number.isInteger(start) || !Number.isInteger(end) ||
      start < fragment.start || end > fragment.end || start < 0 ||
      end <= start || end > doc.text.length || doc.text.slice(start, end) !== quote) return;
  return { start, end, quote };
}

const pagination = new WeakMap();

// Chunk by both code units and line count. Keep the whole source reachable,
// including empty lines. In particular do not break a CRLF or surrogate pair.
export function segments(document) {
  if (pagination.has(document)) return pagination.get(document);
  const { text } = document;
  const result = [];
  let row = 1, start = 0, current = 0;
  let lines = [];
  function addSegment() {
    result.push({ start, end: current, lines });
    lines = [];
    start = current;
  }
  while (current < text.length) {
    const begin = current;
    const limit = Math.min(begin + 5000, text.length);
    while (current < limit && text[current] !== '\n' && text[current] !== '\r') current++;
    const end = current;
    if (text[current] === '\r' && text[current + 1] === '\n') current += 2;
    else if (text[current] === '\n' || text[current] === '\r') current++;
    else if (current < text.length && /[\uD800-\uDBFF]/.test(text[current - 1])) current--;
    const partEnd = Math.min(current, end);
    lines.push({ start: begin, end: partEnd, line: row, next: current });
    if (current > end) row++;
    if (lines.length >= 70 || current - start >= 9000) addSegment();
  }
  if (lines.length || !result.length) addSegment();
  pagination.set(document, result);
  return result;
}

export function validRect(rect) {
  return rect && [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) &&
    rect.x >= 0 && rect.y >= 0 && rect.width > 0 && rect.height > 0 &&
    rect.x + rect.width <= 1.00001 && rect.y + rect.height <= 1.00001;
}
