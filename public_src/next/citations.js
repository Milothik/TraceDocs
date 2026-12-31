import { check, stringField } from './source.js';

// Check a supplied *range*, not just its enclosing block. An adjacent sentence
// may refer to another subject even when both sentences share one fragment.
export function checkSourceCitation(report, claimId, selector) {
  const { documentId, quote, version, start, end, occurrence } = selector;
  const claim = report.claims.find(c => c.id === claimId);
  check(claim, 'Unknown claim');
  stringField(quote, 5000, 'citation text');
  const doc = report.documents.find(d => d.id === documentId);
  const result = { claimId, documentId, start, end, location: 'UNKNOWN_SOURCE', status: 'UNKNOWN', evidenceIds: [] };
  if (!doc) return result;
  if (version && version !== doc.version) return { ...result, location: 'VERSION_MISMATCH' };
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start ||
    end > doc.text.length || doc.text.slice(start, end) !== quote) return { ...result, location: 'TEXT_MISMATCH' };
  let ordinal = 0, pos = -1;
  do { pos = doc.text.indexOf(quote, pos + 1); ordinal++; } while (pos >= 0 && pos < start);
  if (occurrence != null && occurrence !== ordinal)
    return { ...result, location: 'OCCURRENCE_MISMATCH', occurrence: ordinal };
  const links = claim.evidence.filter(e => e.documentId === documentId && e.start >= start && e.end <= end);
  const status = !doc.active ? 'STALE'
    : links.some(e => e.relation === 'CONTRADICTS') ? 'CONTRADICTED'
    : links.some(e => e.relation === 'SUPPORTS') ? 'VALID'
    : links.some(e => e.relation === 'PARTIALLY_SUPPORTS') ? 'PARTIAL'
    : claim.coverage.complete ? 'UNSUPPORTED' : 'INCOMPLETE';
  return { ...result, occurrence: ordinal, status, location: 'EXACT', evidenceIds: links.map(e => e.id) };
}
