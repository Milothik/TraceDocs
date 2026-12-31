import { check, limits, sha256, stringField } from './source.js';

const hash = /^[0-9a-f]{64}$/;
const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' });
const relations = new Set(['SUPPORTS', 'CONTRADICTS', 'QUALIFIES', 'PARTIALLY_SUPPORTS']);

// RFC 6920. Name precisely the UTF-8 bytes that the selectors address.
// No authority, filename, remote URL or claim of binary-file equivalence.
function textIri(digest) {
  const bytes = digest.match(/../g).map(pair => parseInt(pair, 16));
  return 'ni:///sha-256;' + btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

// Application-specific UUIDv8 (RFC 9562 §5.8). Stable within the same audit.
// This is an identifier. A separate verifier must authenticate any assertion.
async function identity(auditId, id) {
  const h = await sha256(JSON.stringify(['tracedocs.annotation.v1', auditId, id]));
  const variant = (8 | (parseInt(h[16], 16) & 3)).toString(16);
  return 'urn:uuid:' + [h.slice(0, 8), h.slice(8, 12), '8' + h.slice(13, 16),
    variant + h.slice(17, 20), h.slice(20, 32)].join('-');
}

// Web Annotation counts Unicode code points in logical order. The source is
// the extracted text/plain stream, without case folding or whitespace edits.
function index(text) {
  const points = new Uint32Array(text.length + 1);
  let count = 0, offset = 0;
  for (const char of text) {
    offset += char.length;
    points[offset] = ++count;
  }
  const segments = segmenter.segment(text);
  const boundary = pos => pos === text.length || segments.containing(pos)?.index === pos;
  return { points, boundary };
}

function selectors(doc, e, context) {
  const { text } = doc;
  const { start, end, quote } = e;
  const { points, boundary } = doc.coordinates ??= index(text);
  check(boundary(start) && boundary(end), 'Selection splits a grapheme');
  const selector = { type: 'TextQuoteSelector', exact: quote };
  if (context > 0) {
    let a = Math.max(0, start - 2 * context), b = Math.min(end + 2 * context, text.length);
    while (a < start && (!boundary(a) || points[start] - points[a] > context)) a++;
    while (b > end && (!boundary(b) || points[b] - points[end] > context)) b--;
    if (a < start) selector.prefix = text.slice(a, start);
    if (b > end) selector.suffix = text.slice(end, b);
  }
  return [selector, { type: 'TextPositionSelector', start: points[start], end: points[end] }];
}

function annotation(report, claim, e, doc, context) {
  const coverage = claim.coverage;
  const { provider } = report;
  return {
    '@context': ['http://www.w3.org/ns/anno.jsonld', {
      prov: 'http://www.w3.org/ns/prov#', td: 'https://github.com/Milothik/TraceDocs#'
    }],
    type: 'Annotation',
    motivation: 'assessing',
    body: { type: 'TextualBody', format: 'text/plain', value: claim.text,
      'td:claimId': claim.id, 'td:kind': claim.kind, 'td:status': claim.status },
    target: { type: 'SpecificResource', source: textIri(doc.textHash), selector: selectors(doc, e, context),
      'td:documentId': doc.id, 'td:version': doc.version, 'td:fragmentId': e.fragmentId,
      'td:utf16Start': e.start, 'td:utf16End': e.end, 'td:extractor': doc.extractor,
      'td:sha256': doc.sha256, 'td:hashScope': doc.hashScope, 'td:lineage': doc.lineage,
      ...(e.page != null ? { 'td:page': e.page } : {}), ...(e.line != null ? { 'td:line': e.line } : {}) },
    'td:relation': e.relation,
    'td:sourceTrust': 'untrusted_document',
    'td:evidenceId': e.id,
    'prov:wasDerivedFrom': {
      type: 'prov:Entity', 'td:auditId': report.auditId, 'td:createdAt': report.createdAt,
      'td:policy': report.policy, 'td:mode': report.mode,
      ...(report.asOf ? { 'td:asOf': report.asOf } : {}),
      'td:complete': coverage.complete, 'td:evaluated': coverage.evaluated, 'td:total': coverage.total,
      'prov:wasGeneratedBy': {
        type: 'prov:Activity', 'td:method': e.method,
        'prov:used': { id: textIri(doc.textHash), type: 'prov:Entity' },
        'prov:wasAssociatedWith': {
          type: 'prov:SoftwareAgent', 'td:provider': provider.id, 'td:version': provider.version
        }
      }
    }
  };
}

/**
 * Project a verifyAnswer report to Web Annotation JSON-LD. No network I/O.
 * Prefix/suffix context is opt-in because it exposes additional source text.
 * Validate the complete audit independently before trusting imported claims.
 */
export async function toAnnotations(report, { context = 0 } = {}) {
  check(Number.isInteger(context) && context >= 0 && context <= 32, 'Invalid context length');
  check(report?.schema === 'tracedocs.audit.v1' && typeof report.auditId === 'string'
    && hash.test(report.auditId), 'Expected a TraceDocs audit');
  check(Array.isArray(report.documents) && report.documents.length <= limits.documents &&
    Array.isArray(report.fragments) && report.fragments.length <= limits.fragments &&
    Array.isArray(report.claims) && report.claims.length <= limits.claims, 'Invalid audit size');

  // Take a snapshot before awaiting the digests. Avoid copying full traces,
  // graph or raw provider output. Only project a fixed set of fields.
  const snapshot = structuredClone({
    auditId: report.auditId, createdAt: report.createdAt, policy: report.policy,
    asOf: report.asOf, provider: report.provider, mode: report.mode, documents: report.documents,
    fragments: report.fragments, claims: report.claims
  });
  // Only scalar metadata may enter a JSON-LD literal. A nested object could
  // otherwise introduce its own context or links to an external resource.
  const strings = (...values) => check(values.every(v => typeof v === 'string'), 'Invalid annotation metadata');
  strings(snapshot.createdAt, snapshot.policy, snapshot.mode, snapshot.provider?.id, snapshot.provider?.version);
  if (snapshot.asOf != null) strings(snapshot.asOf);
  const documents = new Map(), fragments = new Map(), seen = new Set(), output = [];
  let size = 0;
  for (const doc of snapshot.documents) {
    strings(doc.id, doc.version, doc.lineage, doc.extractor, doc.sha256, doc.hashScope);
    stringField(doc.text, limits.characters, 'source text');
    check(!documents.has(doc.id) && doc.offsetUnit === 'utf16' && (size += doc.text.length) <= limits.characters
      && doc.textHash === await sha256(doc.text) && hash.test(doc.version)
      && hash.test(doc.sha256) && (doc.hashScope !== 'utf8_text' || doc.sha256 === doc.textHash),
    'Document digest, unit or identity mismatch');
    delete doc.coordinates;
    documents.set(doc.id, doc);
  }
  for (const f of snapshot.fragments) {
    check(!fragments.has(f.id), 'Duplicate fragment');
    fragments.set(f.id, f);
  }
  for (const claim of snapshot.claims) {
    strings(claim.id, claim.kind, claim.status);
    check(typeof claim.coverage?.complete === 'boolean' && Number.isSafeInteger(claim.coverage.evaluated)
      && Number.isSafeInteger(claim.coverage.total), 'Invalid coverage');
    stringField(claim.text, limits.claimLength, 'claim');
    for (const e of claim.evidence) {
      strings(e.id, e.fragmentId, e.method);
      const doc = documents.get(e.documentId), fragment = fragments.get(e.fragmentId);
      check(doc && fragment?.documentId === doc.id && doc.version === e.version && fragment.version === doc.version
        && Number.isSafeInteger(fragment.start) && Number.isSafeInteger(fragment.end)
        && fragment.start >= 0 && fragment.end <= doc.text.length
        && fragment.line === e.line && fragment.page === e.page
        && [e.line, e.page].every(n => n === null || (Number.isSafeInteger(n) && n > 0))
        && fragment.active && doc.active && fragment.text === doc.text.slice(fragment.start, fragment.end)
        && Number.isSafeInteger(e.start) && Number.isSafeInteger(e.end) && e.start >= fragment.start
        && e.start < e.end && e.end <= fragment.end && e.quote === doc.text.slice(e.start, e.end),
      'Stale or invalid evidence range');
      check(!seen.has(e.id) && relations.has(e.relation), 'Invalid evidence identity or relation');
      seen.add(e.id);
      output.push(annotation(snapshot, claim, e, doc, context));
    }
  }
  // Limit pending digest promises independently of the size of the audit.
  for (let i = 0; i < output.length; i += 64) {
    await Promise.all(output.slice(i, i + 64).map(async item => {
      item.id = await identity(snapshot.auditId, item['td:evidenceId']);
    }));
  }
  return output;
}
