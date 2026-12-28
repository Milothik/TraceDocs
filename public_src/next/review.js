import { check } from './source.js';

const terms = text => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];

// Post-audit reading aid. It never participates in discovery, judgment,
// citation checks, graph construction, or a call to a model.
export function reviewCandidates(report, claimId, { limit = 3 } = {}) {
  const claim = report.claims.find(c => c.id === claimId);
  check(claim && report.schema === 'tracedocs.audit.v1', 'Unknown claim or schema');
  check(Number.isSafeInteger(limit) && limit >= 1 && limit <= 20, 'Invalid review limit');
  if (!claim.verifiable) return [];
  const exclude = new Set(claim.evidence.map(e => e.fragmentId));
  for (const row of report.trace) {
    if (row.relation === 'QUARANTINED') exclude.add(row.fragmentId);
  }
  const keys = new Map([...new Set(terms(claim.text))].map((token,i) => [token,i]));
  const counts = new Map(), rows = [];
  let total = 0;
  for (const f of report.fragments) {
    if (!f.active || exclude.has(f.id)) continue;
    const tokens = terms(f.text);
    const matches = new Map();
    for (const token of tokens) if (keys.has(token)) matches.set(token, (matches.get(token) ?? 0) + 1);
    for (const token of matches.keys()) counts.set(token,(counts.get(token) ?? 0) + 1);
    rows.push({f, matches, length:tokens.length});
    total += tokens.length;
  }
  const average = total / rows.length || 1;
  const idf = new Map([...counts].map(([term, n]) => [term, Math.log(1 + (rows.length - n + .5) / (n + .5))]));
  const k1 = 1.2, b = .75;
  for (const row of rows) {
    const k = k1 * (1 - b + b * row.length / average);
    row.score = [...row.matches].sort(([x],[y]) => keys.get(x) - keys.get(y))
      .reduce((n,[term,tf]) => n + idf.get(term) * tf * (k1 + 1) / (tf + k),0);
  }
  return rows.filter(r=>r.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(({f,score},i)=>({
    kind:'review_candidate', method:'bm25/1', rank:i+1, score, relation:null,
    claimId, fragmentId:f.id, version:f.version, sourceTrust:'untrusted_document'
  }));
}
