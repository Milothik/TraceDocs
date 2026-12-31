import { sha256, check, limits, stringField } from './source.js';
import { decide, statuses, POLICY } from './decision.js';

// Fixed JSON types and lexicographic UTF-16 keys. No Unicode normalization
// here: two byte-distinct spellings must remain distinguishable.
export function canonical(value, depth = 0) {
  check(depth <= 40, 'JSON exceeds receipt nesting limit');
  if (Array.isArray(value)) return '[' + value.map(v => canonical(v, depth+1)).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    check(Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null, 'Expected plain object');
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key], depth+1)).join(',') + '}';
  }
  check(value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value), 'Invalid JSON value');
  return JSON.stringify(value);
}

function checkLinks(claim, documents) {
  check(statuses.includes(claim.status) && Array.isArray(claim.evidence), 'Invalid claim status');
  const cov = claim.coverage;
  check(cov && claim.status === decide(claim, cov, claim.evidence), 'Decision inconsistent with evidence');
  check(claim.evidence.length <= limits.evidence, 'Too many references');
  check([cov.total,cov.evaluated,cov.skipped,cov.previewOnly].every(n => Number.isSafeInteger(n) && n >= 0)
    && cov.total === cov.evaluated + cov.skipped + cov.previewOnly
    && cov.complete === (cov.total === cov.evaluated), 'Invalid coverage');
  if (!cov.complete) check(claim.status === 'EVALUATION_INCOMPLETE', 'Misrepresented coverage');
  const ids = new Set();
  for (const e of claim.evidence) {
    const doc = documents.get(e.documentId);
    check(doc && doc.version === e.version && e.lineage === doc.lineage && doc.active, 'Wrong document version');
    check(!ids.has(e.id) && e.fragmentId.startsWith(doc.id + ':')
      && /^[1-9]\d*$/.test(e.fragmentId.slice(doc.id.length + 1)), 'Invalid evidence reference');
    check(['SUPPORTS','CONTRADICTS','PARTIALLY_SUPPORTS','QUALIFIES'].includes(e.relation)
      && typeof e.quote === 'string' && e.quote.length <= limits.fragmentLength, 'Invalid relationship');
    ids.add(e.id);
    check(Number.isSafeInteger(e.start) && Number.isSafeInteger(e.end) && e.start >= 0 && e.end > e.start
      && e.end <= doc.length && e.end - e.start === e.quote.length, 'Wrong source range');
    if (doc.text !== undefined) check(doc.text.slice(e.start,e.end) === e.quote, 'Quote mismatch');
  }
}

// Omit other claims and non-evidence text by construction. The list of
// versions in scope is still needed to explain an abstention.
export async function makeReceipt(report, claimId) {
  const claim = structuredClone(report.claims.find(c => c.id === claimId));
  check(claim, 'Unknown claim');
  const documentMap = new Map(report.documents.map(d => [d.id, { ...d, length: d.text.length }]));
  checkLinks(claim, documentMap);
  const documents = [...documentMap.values()].map(d => ({
    id: d.id, version: d.version, sha256: d.sha256, hashScope: d.hashScope, textHash: d.textHash,
    extractor: d.extractor, offsetUnit: d.offsetUnit, length: d.length, layoutHash: d.layoutHash,
    active: d.active, validFrom: d.validFrom, validTo: d.validTo, derivedFrom: [...d.derivedFrom], lineage: d.lineage
  }));
  const payload = {
    schema: 'tracedocs.receipt.v1', auditId: report.auditId, policy: report.policy,
    provider: { ...report.provider }, createdAt: report.createdAt, asOf: report.asOf,
    mode: report.mode, claim, documents, trust: 'untrusted_document',
    integrity: 'sha256-canonical-json-v1', calibrated: false
  };
  for (const d of documentMap.values()) check(await sha256(d.text) === d.textHash, 'Source text changed');
  return { ...payload, digest: await sha256(canonical(payload)) };
}

export async function verifyReceipt(receipt, sources = []) {
  const { digest, ...body } = structuredClone(receipt);
  check(body.integrity === 'sha256-canonical-json-v1' && body.trust === 'untrusted_document', 'Unknown receipt format');
  check(body.schema === 'tracedocs.receipt.v1' && body.policy === POLICY && body.calibrated === false,
    'Unknown receipt policy');
  check(await sha256(canonical(body)) === digest, 'Receipt digest mismatch');
  check(Array.isArray(body.documents) && body.documents.length <= limits.documents, 'Invalid receipt sources');
  const docs = new Map(body.documents.map(d => [d.id, d]));
  check(docs.size === body.documents.length && docs.size, 'Invalid document IDs');
  check(Array.isArray(sources) && sources.length <= docs.size, 'Invalid set of sources');
  for (const d of docs.values()) {
    check(d.offsetUnit === 'utf16' && Number.isSafeInteger(d.length) && d.length > 0
      && d.length <= limits.characters && !Object.hasOwn(d, 'text'), 'Invalid source metadata');
    check(['utf8_text','declared_file_bytes'].includes(d.hashScope) && (d.hashScope !== 'utf8_text'
      || d.sha256 === d.textHash), 'Invalid hash scope');
  }
  const supplied = new Set();
  for (const source of sources) {
    const { id, text } = source;
    const d = docs.get(id);
    check(d && !supplied.has(id), 'Unexpected or duplicate source');
    stringField(text, limits.characters, 'source text');
    check(text.length === d.length && await sha256(text) === d.textHash, 'Source text changed');
    supplied.add(id);
    d.text = text;
  }
  checkLinks(body.claim, docs);
  const checked = body.claim.evidence.filter(e => supplied.has(e.documentId)).length;
  return { integrity: 'MATCH', auditId: body.auditId, claimId: body.claim.id,
    sourceTextsChecked: supplied.size, sourceTextsExpected: docs.size,
    evidenceRangesChecked: checked, evidenceRangesExpected: body.claim.evidence.length,
    sourcesComplete: supplied.size === docs.size, authenticityChecked: false, semanticsReevaluated: false };
}
