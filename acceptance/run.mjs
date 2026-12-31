import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { verifyAnswer, checkSourceCitation } from '../public_src/next/index.js';

const sha = value => createHash('sha256').update(value, 'utf8').digest('hex');
export function fixtures() {
  const lines = readFileSync(new URL('olfi/acceptance_cases.jsonl',import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('olfi/acceptance_manifest.json',import.meta.url)));
  assert.equal(sha(lines), manifest.fixture_sha256);
  const rows = lines.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(rows.length, manifest.cases);
  for (const row of rows) {
    for (const d of row.documents) assert.equal(sha(d.text), d.text_sha256);
    for (const s of [...row.provided_citations, ...row.expected.evidence]) {
      const {text} = row.documents.find(d => d.document_id === s.document_id);
      assert.equal(text.slice(...s.span_utf16), s.quote);
      assert.equal([...text].slice(...s.span_codepoints).join(''), s.quote);
      let offset = -1;
      for (let n = 0; n < s.occurrence; n++) offset = text.indexOf(s.quote, offset + 1);
      assert.equal(offset, s.span_utf16[0]);
    }
  }
  return rows;
}

// Explicit allowlist. Gold, labels, notes, roles and supplied citation decisions
// never reach the provider. Source metadata contains no inferred dates.
export function inputOf(row) {
  return {
    documents: row.documents.map(d => ({
      id: d.document_id, name: d.title, text: d.text,
      derivedFrom: d.provenance_group === d.document_id ? [] : [d.provenance_group]
    })),
    claims: [{text: row.claim}], asOf: row.as_of, mode: 'audit'
  };
}

const key = (doc, start, end) => JSON.stringify([doc, start, end]);
const citationMap = {
  WRONG_OCCURRENCE: 'UNSUPPORTED', WRONG_SUBJECT: 'UNSUPPORTED', STALE_CITATION: 'STALE',
  PARTIAL_CITATION: 'PARTIAL', WRONG_SOURCE: 'UNSUPPORTED'
};

export async function evaluate({ provider, maxCalls, save } = {}) {
  const data = fixtures(), cases = [];
  for (const row of data) {
    const report = await verifyAnswer({ ...inputOf(row), provider, maxCalls });
    const [claim] = report.claims;
    const checks = row.provided_citations.map(c => checkSourceCitation(report, claim.id, {
      documentId: c.document_id, quote: c.quote, occurrence: c.occurrence, start: c.span_utf16[0], end: c.span_utf16[1]
    }));
    const actual = new Set(claim.evidence.map(e => key(e.documentId, e.start, e.end)));
    const expected = new Set(row.expected.evidence.map(e => key(e.document_id, ...e.span_utf16)));
    const exact = [...expected].filter(s => actual.has(s)).length;
    const target = row.expected.claim_status;
    const citationTarget = citationMap[row.expected.citation_status] ?? null;
    cases.push({
      caseId: row.case_id, category: row.category, claim: claim.text,
      target, predicted: claim.status, correct: claim.status === target,
      citationTarget, citationChecks: checks, citationCorrect: checks.length ? checks.every(c => c.status === citationTarget) : null,
      exact, retrieved: actual.size, required: expected.size, coverage: claim.coverage,
      falseSupport: claim.status === 'SUPPORTED' && target !== 'SUPPORTED',
      supportingLineages: claim.supportingLineages, auditId: report.auditId,
      provider: report.provider, calls: report.metrics.calls
    });
    save?.(row.case_id, report);
  }
  const total = field => cases.reduce((n, c) => n + Number(c[field]), 0);
  return { schema: 'tracedocs.acceptance.v1', count: cases.length, correct: total('correct'),
    falseSupport: total('falseSupport'), complete: cases.filter(c => c.coverage.complete).length,
    citations: cases.filter(c => c.citationChecks.length).length, citationCorrect: total('citationCorrect'),
    exact: total('exact'), retrieved: total('retrieved'), required: total('required'), calls: total('calls'), cases };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  const result = await evaluate({save: dir ? (id, report) =>
    writeFileSync(resolve(dir, id + '.json'), JSON.stringify(report,null,2) + '\n') : undefined});
  if (dir) writeFileSync(resolve(dir, 'results.json'), JSON.stringify(result,null,2) + '\n');
  const { cases, ...counts } = result;
  console.table(cases.map(({caseId, target, predicted, exact, required}) => ({
    caseId, target, predicted, exact, required
  })));
  console.log(counts);
}
