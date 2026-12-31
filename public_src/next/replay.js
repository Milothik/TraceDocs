import { verifyAnswer } from './index.js';
import { check } from './source.js';
import { canonical } from './receipt.js';
import { localProvider } from './local.js';

// Fail explicitly if a faithful replay needs observations that were never made.
// No network provider is instantiated here, including when replaying a Jev trace.
export async function replayAudit(original) {
  const report = structuredClone(original);
  check(report.schema === 'tracedocs.audit.v1', 'Unknown schema');
  const { provider, mode, asOf } = report;
  const local = provider.id === localProvider.id && provider.version === localProvider.version && provider.method === 'rule';
  const documents = report.documents.map(d => ({
    id: d.id, name: d.name, text: d.text, extractor: d.extractor, spans: d.spans ?? [],
    sha256: d.hashScope === 'declared_file_bytes' ? d.sha256 : undefined,
    derivedFrom: d.derivedFrom, validFrom: d.validFrom, validTo: d.validTo, warnings: d.extractionWarnings ?? []
  }));
  const prompt = report.answer === null
    ? { claims: report.claims.map(c => ({ text: c.text, kind: c.kind, citations: c.citations })) }
    : { answer: report.answer };
  check(report.trace.every(row => !row.error) && report.previews.every(row => !row.error),
    'Partial or failed calls are observations only');
  let block = 0, group = 0;
  const replay = {
    ...provider, evaluate({ fragment, stage }) {
      const row = stage === 'preview' ? report.previews[group++] : report.trace[block++];
      check(row && (row.fragmentId ?? row.id) === fragment.id, 'Trace order mismatch');
      return row;
    }
  };
  const evaluated = await verifyAnswer({ documents, ...prompt, mode, asOf, provider: local ? localProvider : replay });
  check(evaluated.inputHash === report.inputHash && evaluated.auditId === report.auditId, 'Replay identity mismatch');
  const structural = a => ({
    policy: a.policy, claims: a.claims, fragments: a.fragments, coverage: a.coverage,
    graph: a.graph, warnings: a.warnings, plan: a.plan, sourceTrust: a.sourceTrust,
    documents: a.documents.map(({ spans = [], extractionWarnings = [], ...d }) => ({...d, spans, extractionWarnings})),
    trace: a.trace.map(({cached,...r}) => r), previews: a.previews.map(({cached,...r}) => r)
  });
  check(canonical(structural(evaluated)) === canonical(structural(report)), 'Derived fields differ');
  return { status: 'MATCH', auditId: evaluated.auditId, provider,
    method: local ? 'repeat_local_rules' : 'reuse_recorded_observations',
    semanticModelRerun: false, networkCalls: 0, authenticityChecked: false,
    unchecked: ['wall_clock','resource_metrics','file_bytes','external_model'] };
}
