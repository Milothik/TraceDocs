import { check } from './source.js';

export const POLICY = 'tracedocs.claim-policy/1';
export const statuses = ['SUPPORTED', 'PARTIALLY_SUPPORTED', 'CONTRADICTED', 'INSUFFICIENT_EVIDENCE',
  'AMBIGUOUS', 'NOT_VERIFIABLE', 'EVALUATION_INCOMPLETE'];

export function decide(claim, coverage, evidence) {
  if (!claim.verifiable) return 'NOT_VERIFIABLE';
  if (!coverage.complete || !coverage.total) return 'EVALUATION_INCOMPLETE';
  const types = new Set(evidence.map(e => e.relation));
  const parts = new Set(evidence.filter(e => e.relation === 'PARTIALLY_SUPPORTS' && e.part !== null).map(e => e.part));
  const support = types.has('SUPPORTS') || (claim.parts.length > 1 && claim.parts.every((_, i) => parts.has(i)));
  if (types.has('QUALIFIES') || (support && types.has('CONTRADICTS'))) return 'AMBIGUOUS';
  if (types.has('CONTRADICTS')) return 'CONTRADICTED';
  if (support) return 'SUPPORTED';
  if (types.has('PARTIALLY_SUPPORTS')) return 'PARTIALLY_SUPPORTED';
  return 'INSUFFICIENT_EVIDENCE';
}

function checkCitation(reference, fragments, evaluated, evidence) {
  const selected = evidence.filter(e => e.fragmentId === reference);
  const fragment = fragments.get(reference);
  const status = !fragment ? 'UNKNOWN'
    : !fragment.active ? 'UNSUPPORTED'
    : !evaluated.has(reference) ? 'INCOMPLETE'
    : selected.some(e => e.relation === 'CONTRADICTS') ? 'CONTRADICTED'
    : selected.some(e => e.relation === 'SUPPORTS') ? 'VALID' : 'UNSUPPORTED';
  return { reference, status, evidenceIds: selected.map(e => e.id) };
}

export function adjudicate(claim, { rows, coverage, reasons }, fragments, documents) {
  const evidence = [], evaluated = new Set(), flags = new Set(reasons);
  for (const row of rows) {
    if (row.error) continue;
    const f = fragments.get(row.fragmentId);
    evaluated.add(f.id);
    if (row.relation === 'QUARANTINED') { flags.add('UNTRUSTED_INSTRUCTION_SIGNAL'); continue; }
    if (row.relation === 'UNRELATED') continue;
    const doc = documents.get(f.documentId);
    const matches = row.matches.length ? row.matches : [{ relation: row.relation, start: 0, end: f.text.length }];
    for (const match of matches) {
      if (['QUARANTINED', 'UNRELATED'].includes(match.relation)) continue;
      const start = f.start + match.start, end = f.start + match.end;
      const quote = doc.text.slice(start, end);
      check(quote && quote === f.text.slice(match.start, match.end), 'Quote verification failed');
      if (claim.kind === 'quote' && match.relation === 'SUPPORTS' && !quote.includes(claim.text)) {
        flags.add('VERBATIM_MISMATCH');
        continue;
      }
      evidence.push({
        id: claim.id + '.' + (evidence.length + 1), fragmentId: f.id, documentId: doc.id, version: doc.version,
        lineage: doc.lineage, relation: match.relation, part: match.part ?? null, method: row.method,
        scores: row.scores, quote, start, end, page: f.page, line: f.line, section: f.section,
        paragraph: f.paragraph, sourceTrust: 'untrusted_document', quoteKind: 'verbatim_extracted_text'
      });
    }
  }
  const status = decide(claim, coverage, evidence);
  const citationChecks = claim.citations.map(ref => checkCitation(ref, fragments, evaluated, evidence));
  if (citationChecks.some(c => c.status !== 'VALID')) flags.add('CITATION_REVIEW');
  if (status === 'AMBIGUOUS') flags.add('CONFLICT_OR_QUALIFICATION');
  if (status === 'PARTIALLY_SUPPORTED') flags.add('SCOPE_EXCEEDS_EVIDENCE');
  if (!claim.verifiable) flags.add('NON_FACTUAL_FORM');
  const lineages = [...new Set(evidence.map(e => e.lineage))];
  const sensitivity = lineages.map(lineage => {
    const remaining = evidence.filter(e => e.lineage !== lineage);
    const without = decide(claim, coverage, remaining);
    return { lineage, without, changed: without !== status };
  });
  return { ...claim, status, evidence, coverage, reasons: [...flags], citationChecks,
    supportingLineages: new Set(evidence.filter(e => e.relation === 'SUPPORTS').map(e => e.lineage)).size,
    sensitivity };
}
