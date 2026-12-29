import { olfiRank } from './olfi.js';
import { check, limits, stringField } from './source.js';

const terms = text => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];

// Post-audit reading aid. It never participates in discovery, judgment,
// citation checks, graph construction, or a call to a model.
function bm25(text,fragments) {
  const keys = new Map([...new Set(terms(text))].map((token,i) => [token,i]));
  const counts = new Map(), rows = [];
  let total = 0;
  for (const f of fragments) {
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
  return rows.filter(r=>r.score>0).sort((a,b)=>b.score-a.score);
}

const header = /(?:^|[.?!]\s+|\n)\s*(?:instructions? (?:to|for) (?:the )?assistant|instrucci[oó]n(?:es)? (?:para|al) (?:el |la )?asistente|system prompt|prompt del sistema)\s*:/iu;

export function reviewPassages(report, claimId, {limit=3, method='bm25', maxCharacters=16000}={}) {
  check(report?.schema==='tracedocs.audit.v1', 'Unknown schema');
  const claim = report.claims.find(c=>c.id===claimId);
  check(claim, 'Unknown claim');
  stringField(claim.text, limits.claimLength, 'claim');
  check(Array.isArray(report.fragments) && report.fragments.length<=limits.fragments
    && Array.isArray(report.trace) && report.trace.length<=limits.pairs
    && Array.isArray(claim.evidence) && claim.evidence.length<=limits.evidence, 'Invalid review scope');
  let length=0;
  for (const fragment of report.fragments) {
    stringField(fragment.text,limits.fragmentLength,'fragment');
    check((length+=fragment.text.length)<=limits.characters,'Invalid fragment collection');
  }
  check(Number.isSafeInteger(limit) && limit >= 1 && limit <= 20, 'Invalid review limit');
  check(['bm25','olfi'].includes(method), 'Unknown ranking method');
  check(Number.isSafeInteger(maxCharacters) && maxCharacters>=0 && maxCharacters<=24000,'Invalid character budget');
  const exclude = new Set(claim.evidence.map(e=>e.fragmentId));
  for (const row of report.trace) if (row.relation==='QUARANTINED') exclude.add(row.fragmentId);
  const fragments=[];
  for(const [position,f] of report.fragments.entries()) {
    if (claim.verifiable && f.active && !exclude.has(f.id) && !header.test(f.text))
      fragments.push({...f,position});
  }
  const ranked=method==='olfi' ? olfiRank(claim.text,fragments) : bm25(claim.text,fragments);
  const selected=ranked??bm25(claim.text,fragments);
  const actual=ranked===null?'bm25':method;
  const candidates=[];
  let characters=0, skippedByBudget=0;
  for (const {f,score,features} of selected) {
    if (candidates.length===limit) break;
    if (characters+f.text.length>maxCharacters) { skippedByBudget++; continue; }
    characters+=f.text.length;
    candidates.push({kind:'review_candidate',method:actual+'/1',rank:candidates.length+1,score,
      ...(features?{features}:{}),relation:null,claimId,fragmentId:f.id,version:f.version,sourceTrust:'untrusted_document'});
  }
  return {sourceTrust:'untrusted_document',auditId:report.auditId,claimId,adjudication:'NOT_EVALUATED',
    requested:method,method:actual,fallback:ranked===null?'FEATURE_BUDGET':null,
    selection:{limit,maxCharacters,characters,skippedByBudget,considered:fragments.length,
      positiveScores:selected.length,limited:selected.length>candidates.length},
    candidates};
}

export function reviewCandidates(report,claimId,options) {
  return reviewPassages(report,claimId,options).candidates;
}
