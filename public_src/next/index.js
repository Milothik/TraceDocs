import { inspectCollection, sha256 } from './source.js';
import { parseClaims } from './claims.js';
import { executor, coverage, estimate } from './execution.js';
import { adjudicate, POLICY } from './decision.js';
import { evidenceGraph } from './graph.js';

export { inspectCollection, sourceFragment, limits, normalizeWithMap } from './source.js';
export { parseClaims } from './claims.js';
export { compareDocuments } from './compare.js';
export { createEvaluationCache } from './execution.js';
export { localProvider } from './local.js';
export { createJevProvider } from './jev.js';
export { statuses } from './decision.js';

export async function estimateEvaluationCost(input) {
  return estimate(await inspectCollection(input.documents, input), parseClaims(input), input.mode);
}

export async function verifyAnswer(input) {
  const start = performance.now();
  const options = { ...input };
  options.signal?.throwIfAborted();
  const atomic = parseClaims(options);
  const collection = await inspectCollection(options.documents, options);
  const documents = new Map(collection.documents.map(d => [d.id, d]));
  const fragments = new Map(collection.fragments.map(f => [f.id, f]));
  const evaluator = executor(collection, atomic, options);
  const { identity: provider, plan, budget, metrics } = evaluator;
  const claims = [], trace = [], previews = [];
  for (const claim of atomic) {
    const run = await evaluator.run(claim);
    options.signal?.throwIfAborted();
    claims.push(adjudicate(claim, run, fragments, documents));
    trace.push(...run.rows);
    previews.push(...run.previews);
  }
  const count = key => claims.reduce((n, c) => n + c.coverage[key], 0);
  const report = {
    schema: 'tracedocs.audit.v1', policy: POLICY, createdAt: new Date().toISOString(),
    mode: plan.mode, provider, budget, plan, answer: options.answer ?? null, ...collection,
    sourceTrust: 'untrusted_document', claims, trace, previews,
    coverage: coverage(count('total'), count('evaluated'), count('previewOnly')),
    metrics
  };
  report.graph = evidenceGraph(report);
  const scope = [report.schema, POLICY, provider, plan.mode, collection.asOf,
    collection.documents.map(d => [d.id, d.version, d.validFrom, d.validTo, d.derivedFrom]),
    report.answer, claims.map(c => [c.text, c.kind, c.citations])];
  report.inputHash = await sha256(JSON.stringify(scope));
  // Stable across timing and cache use. This is a digest, not a signature.
  report.auditId = await sha256(JSON.stringify([report.inputHash, claims, report.coverage,
    ...[trace, previews].map(rows => rows.map(({ cached, ...r }) => r))]));
  if (metrics.calls && metrics.calls === metrics.callsWithTokens) metrics.tokens = metrics.reportedTokens;
  metrics.latencyMs = Math.round((performance.now() - start) * 100) / 100;
  return report;
}
export { checkSourceCitation } from './citations.js';
export { toAnnotations } from './annotations.js';
export { makeReceipt, verifyReceipt } from './receipt.js';
export { replayAudit } from './replay.js';
export { reviewCandidates, reviewPassages } from './review.js';
