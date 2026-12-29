import { check, limits, stringField } from './source.js';
import { groupsFor, modes } from './plan.js';
import { localProvider } from './local.js';

const known = new Set(['SUPPORTS', 'CONTRADICTS', 'PARTIALLY_SUPPORTS', 'QUALIFIES', 'UNRELATED', 'QUARANTINED']);
const integer = (n, low, high) => Number.isSafeInteger(n) && n >= low && n <= high;
const caches = new WeakMap();

// An explicit in-memory handle prevents global cross-session reuse. No raw
// cache import. Only a provider promising text-only semantics may reuse scores.
export function createEvaluationCache(capacity = 4096) {
  check(integer(capacity, 1, limits.pairs), 'Invalid cache capacity');
  const data = new Map();
  const handle = Object.freeze({ clear: () => data.clear(), get size() { return data.size; } });
  caches.set(handle, { data, capacity, providers: new WeakMap(), serial: 0 });
  return handle;
}

function sanitize(result, fragment) {
  check(result && known.has(result.relation), 'Invalid relation');
  const scores = {};
  const signals = Object.entries(result.scores ?? {});
  check(signals.length <= 32, 'Too many signals');
  for (const [k,v] of signals) {
    check(/^[A-Za-z][\w.-]{0,62}$/.test(k) && Number.isFinite(v) && v >= 0 && v <= 1, 'Invalid score');
    scores[k] = v;
  }
  check(result.tokens == null || integer(result.tokens, 0, 10000000), 'Invalid token count');
  const raw = result.matches ?? [];
  check(Array.isArray(raw) && raw.length <= 100, 'Invalid match set');
  const matches = raw.map(({ relation, start, end, part = null }) => {
    check(known.has(relation) && integer(start, 0, fragment.text.length - 1)
      && integer(end, start + 1, fragment.text.length)
      && !/[\uD800-\uDFFF]/u.test(fragment.text.slice(start, end))
      && (part === null || integer(part, 0, 63)), 'Invalid match');
    return { relation, start, end, part };
  });
  return { relation: result.relation, scores, tokens: result.tokens ?? null, matches,
    choice: result.choice ? stringField(result.choice, 64, 'choice') : null };
}

// Only sanitize() output enters this cache. Each score and span property is a
// primitive. Copy both mutable levels on insertion and on every read so that a
// caller editing its report cannot change another audit's evidence.
function copyJudgment(result) {
  return { ...result, scores: { ...result.scores }, matches: result.matches.map(span => ({ ...span })) };
}

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(); }, ms);
    function stop() { clearTimeout(timer); reject(signal.reason); }
    signal?.addEventListener('abort', stop, { once: true });
  });
}

async function timedCall(provider, args, timeoutMs) {
  const controller = new AbortController();
  const signal = args.signal ? AbortSignal.any([controller.signal, args.signal]) : controller.signal;
  let timeout, stop;
  try {
    signal.throwIfAborted();
    const aborted = new Promise((_, reject) => {
      stop = () => reject(signal.reason);
      signal.addEventListener('abort', stop, { once: true });
      timeout = setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), timeoutMs);
    });
    return await Promise.race([provider.evaluate({ ...args, signal }), aborted]);
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', stop);
  }
}

export function estimate(collection, claims, mode = 'audit') {
  check(modes.includes(mode), 'Invalid mode');
  const active = collection.fragments.filter(f => f.active);
  const count = claims.filter(c => c.verifiable).length;
  const total = active.length * count;
  check(total <= limits.pairs, 'Too many claim-fragment pairs');
  const groups = groupsFor(active, mode);
  return { mode, fragments: active.length, verifiableClaims: count, pairs: total,
    discoveryCalls: groups.length * count, maxCallsWithoutRetries: total + groups.length * count,
    estimatedCost: null, inputTokens: null };
}

export function executor(collection, claims, options) {
  const { mode = 'audit', provider = localProvider, signal: externalSignal, onProgress,
    cache, concurrency = 3, retries = 0, timeoutMs = 20000 } = options;
  check(provider && typeof provider.evaluate === 'function', 'Invalid provider');
  const identity = { id: stringField(provider.id, 100, 'provider'), version: stringField(provider.version, 100, 'version'),
    method: provider === localProvider ? 'rule' : 'model', calibrated: false };
  const maxCalls = options.maxCalls ?? (provider.requiresBudget ? null : limits.pairs * 2);
  check(integer(maxCalls, 0, limits.pairs * 2), 'An explicit integer call budget is required');
  check(integer(concurrency, 1, 16) && integer(retries, 0, 3) && integer(timeoutMs, 1, 120000), 'Invalid execution limits');
  const storage = cache ? caches.get(cache) : null;
  check(!cache || storage, 'Invalid cache handle');
  // Never share observations between instances, even when two adapters
  // accidentally publish the same name and version.
  if (storage && !storage.providers.has(provider)) storage.providers.set(provider, ++storage.serial);
  const controller = new AbortController();
  const signal = externalSignal ? AbortSignal.any([controller.signal, externalSignal]) : controller.signal;
  let links = 0, characters = 0;
  function account(result, fragment) {
    if (result.error || ['UNRELATED','QUARANTINED'].includes(result.relation)) return;
    links += result.matches.length || 1;
    characters += result.matches.length
      ? result.matches.reduce((n, m) => n + m.end - m.start, 0) : fragment.text.length;
    if (links > limits.evidence || characters > limits.quoteCharacters) {
      controller.abort(new RangeError('Evidence output limit exceeded'));
      signal.throwIfAborted();
    }
  }
  const plan = estimate(collection, claims, mode);
  const active = collection.fragments.filter(f => f.active);
  const groups = groupsFor(active, mode);
  const metrics = { calls: 0, cacheHits: 0, retries: 0, failures: 0, tokens: null,
    reportedTokens: 0, callsWithTokens: 0, cost: null, latencyMs: 0 };
  let completed = 0;
  const report = () => onProgress?.({ completed, total: plan.pairs, calls: metrics.calls });
  const errors = [];
  async function judge(claim, fragment, stage, scope) {
    signal?.throwIfAborted();
    const key = scope && scope + fragment.text;
    if (key && storage.data.has(key)) {
      metrics.cacheHits++;
      return { ...copyJudgment(storage.data.get(key)), cached: true };
    }
    for (let attempt = 0; ; attempt++) {
      if (metrics.calls >= maxCalls) return { error: 'BUDGET_EXHAUSTED' };
      metrics.calls++;
      if (attempt) metrics.retries++;
      try {
        const args = { claim: claim.text, fragment: { id: fragment.id, text: fragment.text }, stage, signal };
        const value = provider === localProvider ? provider.evaluate(args) : await timedCall(provider, args, timeoutMs);
        const result = sanitize(value, fragment);
        if (result.tokens !== null) {
          metrics.reportedTokens += result.tokens;
          metrics.callsWithTokens++;
        }
        if (key) {
          if (storage.data.size >= storage.capacity) storage.data.delete(storage.data.keys().next().value);
          storage.data.set(key, copyJudgment(result));
        }
        return { ...result, cached: false };
      } catch (error) {
        signal?.throwIfAborted();
        metrics.failures++;
        const delay = error?.retryAfter ?? 200 * 2 ** attempt;
        if (attempt >= retries || !error?.retryable || !Number.isFinite(delay) || delay > timeoutMs)
          return { error: error?.name === 'TimeoutError' ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR' };
        await pause(Math.max(delay, 1), signal);
      }
    }
  }
  async function batch(claim, list, stage) {
    const results = new Array(list.length);
    // The complete JSON tuple is self-delimiting. Its suffix is the exact
    // passage. Do not normalize whitespace, punctuation, case or Unicode.
    const scope = storage && provider.cacheScope === 'text'
      ? JSON.stringify([storage.providers.get(provider), identity.id, identity.version, stage, claim.text]) : null;
    let next = 0;
    async function worker() {
      while (next < list.length) {
        signal?.throwIfAborted();
        const i = next++;
        results[i] = await judge(claim, list[i], stage, scope);
        if (stage === 'full') {
          account(results[i], list[i]);
          completed++;
          if (completed % 256 === 0) await pause(0, signal);
          report();
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, worker));
    return results;
  }
  async function run(claim) {
    const rows = [], previews = [], reasons = new Set(), previewed = new Set();
    if (!claim.verifiable) return { rows, previews, reasons: [], coverage: coverage(0, 0, 0) };
    const selected = new Set();
    if (groups.length) {
      const decisions = await batch(claim, groups, 'preview');
      for (const [i, group] of groups.entries()) {
        const result = decisions[i];
        if (result.error) reasons.add(result.error);
        for (const f of group.members) {
          if (!result.error) previewed.add(f.id);
          // A failed preview cannot veto the full pass if there is budget left.
          if (result.relation !== 'UNRELATED') selected.add(f.id);
        }
        previews.push({ id: group.id, claimId: claim.id, members: group.members.map(f => f.id), ...result });
      }
    }
    const list = groups.length ? active.filter(f => selected.has(f.id)) : active;
    const results = await batch(claim, list, 'full');
    let evaluated = 0;
    for (const [i, f] of list.entries()) {
      const result = results[i];
      if (result.error) reasons.add(result.error);
      else {
        evaluated++;
        previewed.delete(f.id);
      }
      rows.push({ claimId: claim.id, fragmentId: f.id, method: identity.method, ...result });
    }
    completed += active.length - list.length;
    report();
    if (previewed.size) reasons.add('PREVIEW_ONLY');
    if (!active.length) reasons.add('NO_ACTIVE_SOURCES');
    errors.push(...reasons);
    return { rows, previews, reasons: [...reasons], coverage: coverage(active.length, evaluated, previewed.size) };
  }
  return { run, identity, metrics, plan, errors, budget: { maxCalls, concurrency, retries, timeoutMs } };
}

export function coverage(total, evaluated, previewOnly) {
  return { total, evaluated, previewOnly, skipped: total - evaluated - previewOnly,
    complete: total === evaluated, fraction: total ? evaluated / total : null };
}
