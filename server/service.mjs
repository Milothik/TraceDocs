import { randomBytes } from 'node:crypto';
import { tools, sectionPage } from './contracts.mjs';
import { compactImpact } from './impact.mjs';
import { reviewPolicyChange } from '../public_src/next/impact.js';
import { inspectCollection, verifyAnswer, estimateEvaluationCost, sourceFragment,
  compareDocuments, reviewPassages, createJevProvider } from '../public_src/next/index.js';

const TTL = 15 * 60 * 1000;
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_RETAINED = 48 * 1024 * 1024;
const MAX_PAIRS = 20000;

export class ServiceError extends Error {
  constructor(code, status = 400) { super(code); this.status = status; }
}

const size = value => Buffer.byteLength(JSON.stringify(value));
function paginate(list, { offset = 0, limit = 20 }, key = 'items') {
  const items = [];
  let bytes = 0;
  for (const row of list.slice(offset, offset + limit)) {
    const length = size(row);
    if (length > 128000) throw new ServiceError('ROW_TOO_LARGE', 413);
    if (bytes + length > 128000) break;
    bytes += length;
    items.push(row);
  }
  const next = offset + items.length;
  return { [key]: items, total: list.length, next: next < list.length ? next : null };
}

function rowsOf(report, section, claimId) {
  const claims = claimId ? report.claims.filter(c => c.id === claimId) : report.claims;
  if (!claims.length) throw new ServiceError('UNKNOWN_CLAIM');
  if (claimId && !['claims','sensitivity','evidence','trace','previews'].includes(section))
    throw new ServiceError('FILTER_NOT_APPLICABLE');
  switch (section) {
    case 'claims': return claims.map(({ evidence, ...rest }) => ({ ...rest, evidenceCount: evidence.length }));
    case 'documents': return report.documents.map(({ text, spans, ...metadata }) => metadata);
    case 'fragments': return report.fragments.map(({ text, ...location }) => location);
    case 'evidence': return claims.flatMap(c => c.evidence.map(e => ({ ...e, claimId: c.id })));
    case 'sensitivity': return claims.flatMap(c => c.sensitivity.map(row => ({ ...row, claimId: c.id })));
    case 'trace':
    case 'previews': return report[section].filter(r => !claimId || r.claimId === claimId);
    case 'nodes':
    case 'edges': return report.graph[section];
    default: throw new ServiceError('INVALID_SECTION');
  }
}

// A per-process deployment has one principal per configured credential. A
// random handle is an additional capability and never appears in logs or URLs.
export function createService({ now = Date.now, apiKey, jevCeiling = 0, requester } = {}) {
  const records = new Map();
  let retainedBytes = 0, busy = 0;
  let remaining = Number.isSafeInteger(jevCeiling) && jevCeiling > 0 ? Math.min(jevCeiling, 5000) : 0;
  function forget(handle) {
    const entry = records.get(handle);
    if (entry) {
      clearTimeout(entry.timer);
      records.delete(handle);
      retainedBytes -= entry.size;
    }
  }
  function lookup(handle, principal) {
    const record = records.get(handle);
    if (record && record.expires <= now()) forget(handle);
    if (!records.has(handle) || record.principal !== principal) throw new ServiceError('AUDIT_UNAVAILABLE', 404);
    return record.report;
  }
  function retain(report, principal) {
    const bytes = size(report);
    if (bytes > MAX_BYTES || bytes + retainedBytes > MAX_RETAINED || records.size >= 24)
      return { handle: null, expiresAt: null, warning: 'RETENTION_CAPACITY' };
    const handle = randomBytes(24).toString('hex'), expires = now() + TTL;
    const timer = setTimeout(() => forget(handle), TTL);
    timer.unref();
    records.set(handle, { report, principal, expires, timer, size: bytes });
    retainedBytes += bytes;
    return { handle, expiresAt: new Date(expires).toISOString() };
  }
  async function run(name, args, { principal, signal, onProgress }) {
    if(name==='review_policy_change'){
      const report=await reviewPolicyChange(args,{signal,onProgress});
      signal?.throwIfAborted();
      const result=compactImpact(report);
      if(size(result)>512000)throw new ServiceError('SPLIT_REVIEW_BATCH',413);
      return result;
    }
    if (name === 'inspect_collection') {
      const c = await inspectCollection(args.documents, args);
      return { documents: c.documents, ...paginate(c.fragments, args, 'fragments'), warnings: c.warnings };
    }
    if (name === 'compare_documents') {
      const lines = compareDocuments(args.before, args.after);
      return paginate(args.changesOnly ? lines.filter(l => l.type !== 'unchanged') : lines, args, 'lines');
    }
    if (name === 'estimate_evaluation_cost') return estimateEvaluationCost(args);
    if (name === 'verify_answer') {
      const plan = await estimateEvaluationCost(args);
      if (plan.pairs > MAX_PAIRS) throw new ServiceError('SERVER_PAIR_LIMIT', 413);
      let provider, reserved = 0;
      if (args.provider === 'jev') {
        if (!apiKey || !remaining) throw new ServiceError('JEV_DISABLED_OR_EXHAUSTED', 403);
        if (!args.maxCalls || args.maxCalls > 120 || args.maxCalls > remaining)
          throw new ServiceError('INVALID_JEV_BUDGET', 400);
        const jev = createJevProvider({ apiKey, request: requester });
        reserved = args.maxCalls;
        remaining -= reserved;
        provider = { ...jev, evaluate(input) {
          if (reserved <= 0) throw new ServiceError('BUDGET_EXHAUSTED');
          reserved--;
          return jev.evaluate(input);
        } };
      }
      let report;
      try {
        report = await verifyAnswer({ ...args, provider, signal, onProgress });
        signal?.throwIfAborted();
      } finally { remaining += reserved; }
      const { handle, expiresAt, warning } = args.retain ? retain(report, principal) : { handle:null, expiresAt:null };
      return { ...report, handle, expiresAt, warnings: warning ? [...report.warnings, warning] : report.warnings,
        claims: report.claims.map(c => ({ ...c, firstReferences: c.evidence.slice(0, 3).map(e => e.fragmentId),
          evidenceCount: c.evidence.length })) };
    }
    const report = lookup(args.handle, principal);
    if (name === 'forget_audit') { forget(args.handle); return { deleted: true }; }
    if (name === 'get_source_fragment') return sourceFragment(report, args.fragmentId);
    if (args.section==='review') {
      if (!args.claimId) throw new ServiceError('CLAIM_REQUIRED');
      const {candidates, ...review}=reviewPassages(report,args.claimId,
        {method:args.ranking,limit:args.reviewLimit});
      return {auditId:report.auditId,section:'review',review,...paginate(candidates,args),sourceTrust:report.sourceTrust};
    }
    if (args.ranking || args.reviewLimit) throw new ServiceError('RANKING_NOT_APPLICABLE');
    const list = rowsOf(report, args.section, args.claimId);
    return { auditId: report.auditId, section: args.section, ...paginate(list, args), sourceTrust: report.sourceTrust };
  }

  return {
    async execute(name, raw, context) {
      if (!context?.principal) throw new ServiceError('MISSING_PRINCIPAL', 401);
      if (!Object.hasOwn(tools, name)) throw new ServiceError('UNKNOWN_OPERATION', 404);
      if (busy >= 4) throw new ServiceError('SERVER_BUSY', 429);
      busy++;
      try {
        context.signal?.throwIfAborted();
        const args = tools[name].input.parse(raw);
        const result = await run(name, args, context);
        // Zod strips fields by default. This is the boundary between the
        // retained evidence and the compact public response.
        const schema = name === 'read_audit' ? sectionPage(args.section) : tools[name].output;
        return schema.parse(result);
      } catch (error) {
        if (error instanceof ServiceError) throw error;
        if (context.signal?.aborted) throw new ServiceError('CANCELLED', 408);
        throw new ServiceError('INVALID_INPUT_OR_EVALUATION');
      } finally { busy--; }
    },
    exportAudit(handle, principal) {
      if (!principal) throw new ServiceError('MISSING_PRINCIPAL', 401);
      return structuredClone(lookup(handle, principal));
    },
    close() { for (const key of records.keys()) forget(key); }
  };
}
