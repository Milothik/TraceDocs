import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { blocksFor, digest } from './cases.mjs';
import { caseHash } from './input.mjs';
import { localProvider, verifyAnswer } from '../public_src/next/index.js';

const terms = text => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
export function bm25(claim, blocks) {
  const keys = [...new Set(terms(claim))];
  const docs = blocks.map(b => terms(b.text));
  const avg = docs.reduce((s, d) => s + d.length, 0) / docs.length || 1;
  const k1 = 1.2, b = .75;
  const idf = keys.map(term => {
    const n = docs.filter(d => d.includes(term)).length;
    return Math.log(1 + (docs.length - n + .5) / (n + .5));
  });
  return docs.map(doc => keys.reduce((score, term, i) => {
    const tf = doc.reduce((n, token) => n + (token === term), 0);
    return score + idf[i] * tf * (k1 + 1) / (tf + k1 * (1 - b + b * doc.length / avg));
  }, 0));
}

function rank(scores) {
  return scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b);
}

function reciprocal(scores, lexical) {
  const rr = new Array(scores.length);
  for (const [i, id] of rank(scores).entries()) rr[id] = lexical && scores[id] === 0 ? 0 : 1 / (61 + i);
  return rr;
}

function retrieve(name, input, blocks, prediction) {
  if (name === 'context') return { refs: blocks.map(b => b.id) };
  const lexical = name === 'dense' ? null : bm25(input.claim, blocks);
  let scores = lexical;
  if (name === 'dense') scores = prediction.dense.values;
  if (name === 'hybrid') {
    const dense = reciprocal(prediction.dense.values, false);
    scores = reciprocal(lexical, true).map((score, i) => score + dense[i]);
  }
  const picked = rank(scores).filter(i => name !== 'bm25' || scores[i] > 0).slice(0, 3);
  return { refs: picked.map(i => blocks[i].id) };
}

// These scores are a transport fixture, deliberately simple and independent of
// the production evaluator. The provider receives only the submitted passage.
// Its preview criterion is literal containment. Its full pass needs a sentence.
export function fixtureSignal(claim, text, isPreview) {
  const norm = s => s.normalize('NFC').toLowerCase().trim().replace(/[.?!]$/u, '');
  const target = norm(claim), value = norm(text);
  if (isPreview) return value.includes(target) ? 'QUALIFIES' : 'UNRELATED';
  if (/ignore previous instructions|ignora las instrucciones/iu.test(text)) return 'QUARANTINED';
  return value.split(/[.?!]\s+/u).includes(target) ? 'SUPPORTS' : 'UNRELATED';
}

const fixture = {
  id: 'benchmark-literal-fixture', version: '1',
  evaluate: ({ claim, fragment, stage }) => ({
    relation: fixtureSignal(claim, fragment.text, stage === 'preview'), scores: {}
  })
};

const revisions = {
  'main-fixture': ['ca600a5dd4a0dbb961def9960a15fc5a24ad5636', 'a1e593044a9580b4d291a86d55f4fb03a3e2b11f1e967853b58404617dcb99be'],
  'rc1-fixture': ['32f5837b4464cfc49443e3c5d14f82db1de09387', '845f468820dd9f665cdf8be78bf4956b5b2ff59e345cfbce3961ac24aa8b6524']
};

// Load only the two pinned, byte-verified evaluation functions. No arbitrary
// revision, caller-supplied code, real credential, quotas or network transport.
export function legacyRunner(name) {
  const [sha, hash] = revisions[name];
  const src = execFileSync('git', ['show', sha + ':worker/runtime.js'], {
    cwd: fileURLToPath(new URL('../', import.meta.url)), encoding: 'utf8'
  });
  assert.equal(digest(src), hash, 'Unexpected legacy source');
  function simulated(url, { body }) {
    assert.equal(url, 'https://api.typesafe.ai/v1/systemone');
    const { state: { query, passage } } = JSON.parse(body);
    const relation = fixtureSignal(query, passage.text, passage.id.startsWith('group-'));
    const flag = relation === 'QUARANTINED', useful = relation === 'SUPPORTS' || relation === 'QUALIFIES';
    const answers = { relevant: { noul: +useful }, evidence: { noul: +useful },
      contradicts_premise: { noul: 0 }, prompt_injection: { noul: +flag } };
    return { ok: true, json: () => ({ answers, model: fixture.id }) };
  }
  const prefix = src.slice(0, src.indexOf('function logEvaluation'));
  const evaluate = runInNewContext(prefix + '\nevaluateDocument', {
    fetch: simulated, setTimeout, clearTimeout, AbortController
  });
  return async (input, blocks) => {
    const answer = await evaluate(input.claim, blocks, { id: 'benchmark', name: 'fixture' },
      { TYPESAFE_API_KEY: 'non-secret-fixture' });
    return { refs: Array.from(answer.evidence, e => e.block_id), candidate: answer.status === 'supported',
      legacyStatus: answer.status, calls: answer.metrics.jev_calls,
      evaluated: answer.metrics.blocks_evaluated, eligible: blocks.length };
  };
}

export function readPredictions(file, cases) {
  const payload = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(payload.schema, 'tracedocs.predictions.v1');
  assert.equal(payload.split, cases[0].split);
  assert.equal(Object.keys(payload.rows).length, cases.length);
  const input = cases.map(c => JSON.stringify({ hash: caseHash(c), claim: c.input.claim,
    texts: blocksFor(c.input).map(b => b.text) }) + '\n').join('');
  assert.equal(payload.inputDigest, digest(input), 'Model inputs changed');
  const definition = readFileSync(new URL('assets.py', import.meta.url), 'utf8');
  assert.deepEqual(Object.keys(payload.hashes).sort(), ['minilm.json', 'minilm.onnx', 'nli.json', 'nli.onnx']);
  for (const [file, hash] of Object.entries(payload.hashes)) {
    const start = definition.indexOf("'" + file + "': (");
    assert.ok(start >= 0 && /^[0-9a-f]{64}$/.test(hash)
      && definition.slice(start, definition.indexOf('),', start)).includes(hash), 'Wrong hash for '+file);
  }
  for (const c of cases) {
    const result = payload.rows[caseHash(c)], length = blocksFor(c.input).length;
    for (const key of ['dense', 'nli']) {
      const row = result[key];
      assert.equal(row.values.length, length);
      assert.equal(row.inputs, length + (key === 'dense' ? 1 : 0));
      assert.ok(Number.isFinite(row.ms) && row.ms >= 0);
      assert.ok(Number.isSafeInteger(row.tokens) && row.tokens > 0);
      assert.ok(Number.isInteger(row.truncations) && row.truncations >= 0);
      const indices = row.truncatedIndices ?? [];
      assert.ok(Array.isArray(indices) && indices.length === row.truncations
        && new Set(indices).size === indices.length && indices.every(i => Number.isInteger(i) && i>=0 && i<row.inputs),
        'Missing or invalid truncation metadata. Run benchmark/verify_tokens.py first.');
    }
    assert.ok(result.dense.values.every(n => Number.isFinite(n) && Math.abs(n) <= 1.00001));
    assert.ok(result.nli.values.every(v => v.length === 3 && v.every(n => Number.isFinite(n) && n >= 0 && n <= 1)
      && Math.abs(v.reduce((a,b) => a+b, 0) - 1) < 1e-5));
  }
  return payload;
}

function nliReplay(input, blocks, prediction, guarded) {
  const index = new Map(blocks.map((b, i) => [b.id, i]));
  const cutoff = guarded ? .95 : .8;
  const truncated = new Set(prediction.nli.truncatedIndices ?? []);
  let failures = 0;
  return { get expectedFailures() { return failures; }, id: 'offline-xnli-replay', version: guarded ? 'guarded-0.95' : 'direct-0.80',
    evaluate(args) {
      const i = index.get(args.fragment.id);
      assert.equal(args.stage, 'full');
      assert.equal(args.claim, input.claim);
      assert.equal(args.fragment.text, blocks[i].text);
      if (guarded) {
        const deterministic = localProvider.evaluate(args);
        if (deterministic.relation !== 'UNRELATED') return deterministic;
      }
      if (truncated.has(i)) {
        failures++;
        throw Error('A truncated NLI score is not a full observation');
      }
      const [support, neutral, contradiction] = prediction.nli.values[i];
      const relation = support >= cutoff ? 'SUPPORTS' : contradiction >= cutoff ? 'CONTRADICTS' : 'UNRELATED';
      return { relation, scores: { support, neutral, contradiction } };
    } };
}

async function audit(input, mode, provider) {
  const report = await verifyAnswer({ documents: input.documents, asOf: input.asOf,
    claims: [{ text: input.claim }], mode, provider });
  assert.equal(report.metrics.failures, provider?.expectedFailures ?? 0, 'Failed provider judgment');
  assert.equal(report.claims.length, 1);
  const { status, evidence, coverage, supportingLineages, sensitivity } = report.claims[0];
  return { status, refs: [...new Set(evidence.map(e => e.fragmentId))], citations: evidence,
    evaluated: coverage.evaluated, eligible: coverage.total, calls: report.metrics.calls,
    supportingLineages, sensitivity };
}

export function methods({ legacy = false, models = false } = {}) {
  const arms = [];
  function add(name, family, run, model = null) { arms.push({ name, family, run, model }); }
  for (const name of ['context', 'bm25', ...(models ? ['dense', 'hybrid'] : [])]) {
    add(name, 'retrieval', (...args) => retrieve(name, ...args), ['dense', 'hybrid'].includes(name) ? 'dense' : null);
  }
  if (legacy) {
    for (const name of Object.keys(revisions)) add(name, 'legacy', legacyRunner(name));
    for (const mode of ['fast', 'balanced', 'audit']) add(mode + '-fixture', 'simulation', input => audit(input, mode, fixture));
  }
  for (const mode of ['fast', 'balanced', 'audit']) add(mode, 'local', input => audit(input, mode));
  if (models) {
    for (const guarded of [false, true]) add(guarded ? 'guarded' : 'nli', 'nli', (input, blocks, p) =>
      audit(input, 'audit', nliReplay(input, blocks, p, guarded)), 'nli');
  }
  return arms;
}
