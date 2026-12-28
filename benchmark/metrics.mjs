import assert from 'node:assert/strict';
import { blocksFor, labels } from './cases.mjs';

const ratio = (a,b) => b ? a / b : null;
const bit = value => value ? 1 : 0;
const f1 = (tp, predicted, expected) => ratio(2 * tp, predicted + expected);

export function scoreCase(c, result) {
  const { gold } = c, { status, refs, citations } = result;
  const blocks = new Map(blocksFor(c.input).map(b => [b.id, b]));
  const returned = new Set(refs);
  assert.equal(returned.size, refs.length);
  const goldRefs = Object.keys(gold.evidence);
  const counts = {
    n: 1, available: blocks.size, returned: refs.length, gold: goldRefs.length,
    retrieved: goldRefs.filter(id => returned.has(id)).length,
    hasRationale: bit(gold.rationales.length),
    coveredRationale: bit(gold.rationales.some(set => set.every(id => returned.has(id)))),
    calls: result.calls ?? 0, eligible: result.eligible ?? 0, evaluated: result.evaluated ?? 0,
    legacy: bit(result.legacyStatus), legacyCandidate: bit(result.candidate),
    legacyIncomplete: bit(result.legacyStatus === 'evaluation_incomplete'),
    legacyIncompleteButDecided: bit(result.legacyStatus && result.eligible > result.evaluated
      && result.legacyStatus !== 'evaluation_incomplete')
  };
  if (status === undefined) return counts;
  assert.ok(labels.includes(status), 'Unrecognized status');
  assert.ok(Array.isArray(citations));
  assert.deepEqual(returned, new Set(citations.map(e => e.fragmentId)));
  const signed = new Set();
  let validRanges = 0;
  for (const e of citations) {
    const b = blocks.get(e.fragmentId);
    if (!b || b.documentId !== e.documentId || !Number.isInteger(e.start) || !Number.isInteger(e.end)
      || e.start < b.start || e.end > b.end || e.start >= e.end
      || b.text.slice(e.start - b.start, e.end - b.start) !== e.quote) continue;
    validRanges++;
    if (e.relation === gold.evidence[e.fragmentId]) signed.add(e.fragmentId);
  }
  // An isolated member of a multi-sentence SciFact rationale cannot by
  // itself earn a correct entailment/contradiction citation.
  const cited = c.origin === 'SciFact-dev'
    ? new Set(gold.rationales.filter(set => set.every(id => signed.has(id))).flat()) : signed;
  const contradiction = Object.values(gold.evidence).includes('CONTRADICTS');
  const contradicted = citations.some(e => e.relation === 'CONTRADICTS');
  const absence = ['NOT_VERIFIABLE', 'INSUFFICIENT_EVIDENCE'].includes(gold.status);
  const shouldSupport = gold.status === 'SUPPORTED';
  const supports = status === 'SUPPORTED';
  const duplicate = c.kind === 'derivative';
  return Object.assign(counts, {
    verified: 1, exact: bit(status === gold.status), incomplete: bit(status === 'EVALUATION_INCOMPLETE'),
    citations: citations.length, correctlyCited: cited.size, validRanges,
    supportCorrect: bit(supports === shouldSupport), supported: bit(supports),
    trueSupported: bit(supports && shouldSupport), shouldSupport: bit(shouldSupport),
    falseSupport: bit(supports && !shouldSupport), nonSupport: bit(!shouldSupport),
    contradictions: bit(contradiction), flagged: bit(contradicted), detected: bit(contradiction && contradicted),
    absence: bit(absence), abstained: bit(absence && status === gold.status),
    duplicate: bit(duplicate), oneLineage: bit(duplicate && result.supportingLineages === 1),
    sensitive: bit(duplicate && result.sensitivity?.length === 1 && result.sensitivity[0].changed
      && result.sensitivity[0].without === 'INSUFFICIENT_EVIDENCE')
  });
}

export function combine(rows) {
  const totals = {};
  for (const row of rows) {
    for (const key of Object.keys(row)) totals[key] = (totals[key] ?? 0) + row[key];
  }
  return totals;
}

export function rates(c) {
  const result = {
    evidencePrecision: ratio(c.retrieved, c.returned),
    evidenceRecall: ratio(c.retrieved, c.gold),
    evidenceF1: f1(c.retrieved, c.returned, c.gold),
    rationaleRecall: ratio(c.coveredRationale, c.hasRationale),
    returnedFraction: ratio(c.returned, c.available), coverage: ratio(c.evaluated, c.eligible)
  };
  if (c.legacy) {
    result.candidateRate = ratio(c.legacyCandidate, c.legacy);
    result.incompleteRate = ratio(c.legacyIncomplete, c.legacy);
  }
  if (!c.verified) return result;
  return Object.assign(result, {
    citationPrecision: ratio(c.correctlyCited, c.citations),
    citationRecall: ratio(c.correctlyCited, c.gold),
    citationF1: f1(c.correctlyCited, c.citations, c.gold),
    locatorAccuracy: ratio(c.validRanges, c.citations),
    statusAccuracy: ratio(c.exact, c.verified),
    claimSupportAccuracy: ratio(c.supportCorrect, c.verified),
    supportRecall: ratio(c.trueSupported, c.shouldSupport),
    contradictionPrecision: ratio(c.detected, c.flagged),
    contradictionRecall: ratio(c.detected, c.contradictions),
    contradictionF1: f1(c.detected, c.flagged, c.contradictions),
    abstentionAccuracy: ratio(c.abstained, c.absence),
    falseSupportRate: ratio(c.falseSupport, c.nonSupport),
    incompleteRate: ratio(c.incomplete, c.verified),
    derivativeLineageAccuracy: ratio(c.oneLineage, c.duplicate),
    derivativeSensitivityAccuracy: ratio(c.sensitive, c.duplicate)
  });
}

export function percentile(values, p) {
  if (!values.length) return null;
  const sorted = values.slice().sort((x, y) => x - y);
  return sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)];
}

// Reuse the same source-group draws for paired analyses. Resampling individual
// perturbations would count correlated variants as independent observations.
export const bootstrapSpec = { repetitions: 2000, seed: 20261228, level: .95 };
export function resample(groups, compare, repetitions = bootstrapSpec.repetitions) {
  if (groups.length < 2) return {};
  if (compare) assert.equal(compare.length, groups.length);
  let seed = bootstrapSpec.seed;
  const draw = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * groups.length);
  };
  const names = ['evidenceRecall', 'evidenceF1', 'citationF1', 'statusAccuracy', 'falseSupportRate', 'contradictionF1'];
  const samples = Object.fromEntries(names.map(name => [name, []]));
  const keys = Object.keys(groups[0]);
  const columns = rows => Object.fromEntries(keys.map(k => [k, rows.map(c => c[k] ?? 0)]));
  const A = columns(groups), B = compare && columns(compare);
  function replicate(table, draw) {
    const totals = {};
    for (const k of keys) {
      let sum = 0;
      const column = table[k];
      for (const i of draw) sum += column[i];
      totals[k] = sum;
    }
    return rates(totals);
  }
  for (let i = 0; i < repetitions; i++) {
    const ids = Array.from({ length: groups.length }, draw);
    const a = replicate(A, ids), b = B && replicate(B, ids);
    for (const key of names) {
      if (a[key] != null && (!B || b[key] != null)) samples[key].push(a[key] - (B ? b[key] : 0));
    }
  }
  return Object.fromEntries(names.filter(k => samples[k].length).map(k => [k, {
    low: percentile(samples[k], .025), high: percentile(samples[k], .975), valid: samples[k].length
  }]));
}
