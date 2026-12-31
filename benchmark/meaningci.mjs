import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { digest, labels } from './cases.mjs';

// Each probe scores the same cases before and after the change. Every target is
// a success, so all decreases have the same direction. Raw IDs stay offline.
const probes = [
  ['retrieval', 'scope', 'Were all reference fragments found?', (g, a) => g.gold ? a.retrieved === g.gold : undefined],
  ['citations', 'direct', 'Did every citation point to the right text with the right evidence relation and cover every reference?',
    (g, a) => g.gold ? a.correctCitations === g.gold && a.citations === g.gold : undefined],
  ['abstention', 'negative', 'Did the verifier abstain for the correct reason?',
    (g, a) => ['INSUFFICIENT_EVIDENCE', 'NOT_VERIFIABLE'].includes(g.status) ? a.outcome === g.status : undefined],
  ['contradiction', 'exception', 'Did the verifier flag a contradiction when present?',
    (g, a) => g.contradictions ? !!a.detected : undefined],
  ['support', 'counterfactual', 'Did the verifier avoid an unsupported assertion?',
    (g, a) => g.status !== 'SUPPORTED' ? a.outcome !== 'SUPPORTED' : undefined],
  ['status', 'direct', 'Did the claim receive the correct documentary status?', (g, a) => a.outcome === g.status],
  ['semantic', 'inverse', 'Did a paraphrase or translation retain its supported status?',
    (g, a) => ['paraphrase', 'cross-language'].includes(g.kind) ? a.outcome === 'SUPPORTED' : undefined],
  ['coverage', 'scope', 'Was every active fragment evaluated for a verifiable claim?',
    (g, a) => g.status !== 'NOT_VERIFIABLE' ? a.eligible > 0 && a.evaluated === a.eligible : undefined]
];

function vector(passed, total) {
  return {
    model: 'tracedocs-empirical', provider_version: 'trace-bench-v1', provenance: 'fixture',
    probability_semantics: 'Empirical fractions of benchmark outcomes. No model confidence or truth probability.',
    probabilities: { YES: passed / total, NO: (total - passed) / total, NOT_ESTABLISHED: 0 }
  };
}

export function jsd(left, right) {
  let bits = 0;
  for (const key of ['YES', 'NO', 'NOT_ESTABLISHED']) {
    const p = left[key], q = right[key], m = (p + q) / 2;
    if (p) bits += .5 * p * Math.log2(p / m);
    if (q) bits += .5 * q * Math.log2(q / m);
  }
  return bits;
}

function rowsOf(run, arm) {
  assert.equal(run.schema, 'tracedocs.records.v1');
  assert.match(run.dataset, /^[a-f0-9]{64}$/);
  assert.equal(run.outputs, digest(JSON.stringify(run.records)), 'Records changed');
  const results = new Map();
  for (const r of run.records) {
    const a = r.results[arm];
    assert.ok(a && labels.includes(a.outcome), 'Select an arm with claim statuses');
    assert.ok(!results.has(r.id) && labels.includes(r.gold), 'Invalid row');
    for (const field of ['retrieved','returned','gold','correctCitations','citations','validRanges',
      'contradictions','detected','eligible','evaluated']) {
      assert.ok(Number.isSafeInteger(a[field]) && a[field] >= 0, 'Invalid count ' + field);
    }
    assert.ok(a.retrieved <= Math.min(a.gold, a.returned) && a.correctCitations <= Math.min(a.validRanges, a.gold)
      && a.validRanges <= a.citations && a.evaluated <= a.eligible && a.detected <= a.contradictions && a.contradictions <= 1);
    results.set(r.id, {
      facts: { hash: r.hash, kind: r.kind, status: r.gold, gold: a.gold, contradictions: a.contradictions },
      result: a
    });
  }
  assert.ok(results.size > 0);
  return results;
}

export function compare(before, after, source = 'audit', candidate = 'audit') {
  assert.equal(before.dataset, after.dataset, 'Different benchmark inputs or labels');
  const a = rowsOf(before, source), b = rowsOf(after, candidate);
  assert.equal(a.size, b.size, 'Missing evaluations');
  const payload = { probes: [], source: [], candidate: [] }, changes = [], omitted = [];
  for (const [id, family, question, score] of probes) {
    const losses = [], gains = [];
    let total = 0, left = 0, right = 0;
    for (const [key, row] of a) {
      const match = b.get(key);
      assert.deepEqual(match?.facts, row.facts, 'Mismatched case ' + key);
      const old = score(row.facts, row.result), fresh = score(row.facts, match.result);
      if (old === undefined) continue;
      total++;
      left += +old;
      right += +fresh;
      if (old && !fresh) losses.push(key);
      if (fresh && !old) gains.push(key);
    }
    if (!total) { omitted.push(id); continue; }
    const from = vector(left, total), to = vector(right, total);
    payload.probes.push({ id, question, semantic_invariant_id: id.toUpperCase(), family,
      importance: 'critical', target: 'YES', choices: ['YES','NO','NOT_ESTABLISHED'] });
    payload.source.push(from);
    payload.candidate.push(to);
    changes.push({ id, total, before: left, after: right, delta: (right - left) / total,
      jsdBits: jsd(from.probabilities, to.probabilities), losses, gains });
  }
  const zeroSuccess = changes.filter(c => !c.after).map(c => c.id);
  return {
    report: { schema: 'tracedocs.regression.v1', dataset: before.dataset, source, candidate,
      before: before.outputs, after: after.outputs, changes, omitted, zeroSuccess,
      requiresReview: zeroSuccess.length > 0 || changes.some(c => c.losses.length > 0) || omitted.length > 0 },
    payload
  };
}

// Check that a returned observation describes this specific payload. This
// does not attest who ran the comparison or whether the inputs were truthful.
export function checkVectorResult(payload, result) {
  assert.equal(result.measurement_origin, 'caller_supplied_unverified');
  assert.equal(result.probe_count, payload.probes.length);
  assert.equal(result.probes.length, payload.probes.length);
  const values = [];
  for (const [i,row] of result.probes.entries()) {
    for (const [key,value] of Object.entries(payload.probes[i])) assert.deepEqual(row.probe[key],value);
    for (const key of ['source','candidate']) assert.deepEqual(row[key],payload[key][i]);
    const measured = jsd(row.source.probabilities,row.candidate.probabilities);
    assert.ok(Math.abs(measured - row.jsd) <= 1e-12, 'Per-probe divergence differs');
    values.push(measured);
  }
  assert.ok(Math.abs(Math.max(...values) - result.max_jsd) <= 1e-12);
  assert.ok(Math.abs(values.reduce((a,b)=>a+b,0)/values.length - result.mean_jsd) <= 1e-12);
  return {probes:values.length, matched:true, authenticated:false};
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    source: { type: 'string' }, candidate: { type: 'string' }, payload: { type: 'string' },
    out: { type: 'string' }, response: { type: 'string' }, strict: { type: 'boolean' }
  } });
  assert.equal(positionals.length, 2, 'Pass before.json and after.json record files');
  const [before, after] = positionals.map(p => JSON.parse(readFileSync(p, 'utf8')));
  const { report, payload } = compare(before, after, values.source, values.candidate);
  if (values.response) console.log(checkVectorResult(payload,JSON.parse(readFileSync(values.response,'utf8'))));
  for (const [file, value] of [[values.payload, payload], [values.out, report]]) {
    if (file) writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  }
  console.table(report.changes.map(({ losses, gains, ...s }) => ({ ...s, losses: losses.length, gains: gains.length })));
  console.log('Unmeasured channels:', report.omitted.join(', ') || 'none');
  console.log('Channels without a candidate success:', report.zeroSuccess.join(', ') || 'none');
  console.log(report.requiresReview ? 'Review losses, unmeasured channels or zero successes' : 'No measured losses');
  if (report.requiresReview && values.strict) process.exitCode = 1;
}
