import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { performance } from 'node:perf_hooks';
import { platform, arch } from 'node:os';
import { loadCases, caseHash } from './input.mjs';
import { digest, blocksFor } from './cases.mjs';
import { methods, readPredictions } from './methods.mjs';
import { scoreCase, combine, rates, resample, bootstrapSpec, percentile } from './metrics.mjs';

const { values } = parseArgs({ options: {
  split: { type: 'string', default: 'development' }, assets: { type: 'string' },
  legacy: { type: 'boolean' }, predictions: { type: 'string' },
  out: { type: 'string' }, records: { type: 'string' }
} });
const cases = loadCases(values.split, values.assets);
const predictions = values.predictions ? readPredictions(values.predictions, cases) : null;
const arms = methods({ legacy: values.legacy, models: !!predictions });
const logs = new Map(arms.map(a => [a.name, []]));
const records = [];
const sample = () => Object.fromEntries(['heapUsed', 'rss'].map(k => [k, process.memoryUsage()[k]]));
const sampledMax = sample();

function sources(folder) {
  const url = new URL(folder, import.meta.url);
  const files = readdirSync(url).filter(n => /\.(?:m?js|py|tsv)$/.test(n)).sort();
  return Object.fromEntries(files.map(n => [n, digest(readFileSync(new URL(n, url)))]));
}
const files = () => ({ next: sources('../public_src/next/'), bench: sources('./') });
const hashes = files();

// Rotate first arm to reduce systematic warm-up and GC bias.
for (const [i,c] of cases.entries()) {
  const { input, gold } = c, blocks = blocksFor(input), hash = caseHash(c);
  const prediction = predictions?.rows[hash];
  const row = { id: c.id, group: c.group, kind: c.kind, hash, gold: gold.status, results: {} };
  for (let j = 0; j < arms.length; j++) {
    const { name, run, model } = arms[(i + j) % arms.length];
    const start = performance.now();
    const result = await run(input, blocks, prediction);
    const elapsed = performance.now() - start;
    const counts = scoreCase(c, result);
    const inference = model && prediction[model];
    const ms = elapsed + (inference?.ms ?? 0);
    logs.get(name).push({ group: c.group, kind: c.kind, domain: c.domain, lang: c.lang, counts, ms,
      outcome: result.status ?? result.legacyStatus, target: gold.status, inference });
    row.results[name] = { outcome: result.status ?? result.legacyStatus ?? null,
      retrieved: counts.retrieved, returned: counts.returned, gold: counts.gold,
      correctCitations: counts.correctlyCited, citations: counts.citations,
      validRanges: counts.validRanges, detected: counts.detected, contradictions: counts.contradictions,
      coveredRationale: counts.coveredRationale, eligible: counts.eligible, evaluated: counts.evaluated,
      calls: counts.calls, refs: result.refs };
  }
  records.push(row);
  const usage = sample();
  for (const key of Object.keys(usage)) sampledMax[key] = Math.max(sampledMax[key], usage[key]);
}
if (JSON.stringify(hashes) !== JSON.stringify(files())) throw Error('Source changed during run');

function breakdown(rows, key, names) {
  const buckets = new Map();
  for (const row of rows) {
    if (!buckets.has(row[key])) buckets.set(row[key], []);
    buckets.get(row[key]).push(row.counts);
  }
  return Object.fromEntries(Array.from(buckets, ([value, list]) => {
    const totals = combine(list), measures = rates(totals);
    return [value, { n: list.length, ...Object.fromEntries(names.map(k => [k, measures[k]])) }];
  }));
}

function groups(rows) {
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.group)) map.set(row.group, []);
    map.get(row.group).push(row.counts);
  }
  return Array.from(map.values(), combine);
}

function summary({ name, family, model }) {
  const rows = logs.get(name), counts = combine(rows.map(r => r.counts)), metrics = rates(counts);
  const ms = rows.map(r => r.ms), samples = groups(rows);
  const confusion = {};
  for (const { outcome, target } of rows) {
    if (!outcome) continue;
    const cell = confusion[target] ??= {};
    cell[outcome] = (cell[outcome] ?? 0) + 1;
  }
  const inferred = model ? combine(rows.map(r => ({
    tokens: r.inference.tokens, inputs: r.inference.inputs, truncations: r.inference.truncations
  }))) : null;
  const fields = ['evidenceRecall', 'statusAccuracy', 'falseSupportRate', 'coverage', 'incompleteRate'];
  const reference = family === 'simulation' || family === 'legacy' ? 'audit-fixture' : 'audit';
  const base = groups(logs.get(reference)), baseStats = rates(combine(base));
  const differences = {};
  if (name !== reference) {
    const paired = resample(samples, base);
    for (const key of Object.keys(paired)) {
      if (metrics[key] == null || baseStats[key] == null) continue;
      differences[key] = { delta: metrics[key] - baseStats[key], ...paired[key] };
    }
  }
  return {
    family, counts, metrics, confusion, ci: resample(samples), paired: { reference, differences },
    byKind: breakdown(rows, 'kind', fields), byLanguage: breakdown(rows, 'lang', fields),
    byDomain: breakdown(rows, 'domain', fields),
    resources: { p50ms: percentile(ms, .5), p95ms: percentile(ms, .95), modelInputs: inferred,
      externalCalls: 0, billableTokens: null, cost: null }
  };
}

const report = {
  schema: 'tracedocs.benchmark.v1', split: values.split, cases: cases.length,
  groups: new Set(cases.map(c => c.group)).size, dataset: digest(JSON.stringify(cases)),
  outputs: digest(JSON.stringify(records)), hashes, bootstrap: bootstrapSpec,
  host: { node: process.version, os: platform(), arch: arch(), sampledMax },
  onnx: predictions ? { verifiedAssets: predictions.hashes, sampledRssBytes: predictions.sampledRssBytes,
    setupSeconds: predictions.setupSeconds } : null,
  arms: Object.fromEntries(arms.map(arm => [arm.name, summary(arm)]))
};

function save(path, data) {
  if (path) writeFileSync(path, JSON.stringify(data, (_key, value) =>
    typeof value === 'number' && !Number.isInteger(value) ? +value.toFixed(7) : value, 2) + '\n',
    { flag: 'wx', mode: 0o600 });
}
save(values.out, report);
save(values.records, { schema: 'tracedocs.records.v1', dataset: report.dataset,
  split: report.split, outputs: report.outputs, records });

console.log(report.split, report.cases, 'cases,', report.groups, 'source groups');
const display = x => x == null ? '—' : x.toFixed(3);
console.table(Object.entries(report.arms).map(([method, arm]) => ({
  method, P: display(arm.metrics.evidencePrecision), R: display(arm.metrics.evidenceRecall),
  F1: display(arm.metrics.evidenceF1), citationF1: display(arm.metrics.citationF1),
  status: display(arm.metrics.statusAccuracy), falseSupport: display(arm.metrics.falseSupportRate),
  coverage: display(arm.metrics.coverage), localCalls: arm.counts.calls, p95ms: display(arm.resources.p95ms)
})));
console.log('No online provider calls. Fixture rows measure simulated routing only. See benchmark/README.md.');
