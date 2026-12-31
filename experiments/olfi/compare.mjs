import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { loadCases } from '../../benchmark/input.mjs';
import { combine, rates, resample, bootstrapSpec } from '../../benchmark/metrics.mjs';
import { digest } from '../../benchmark/cases.mjs';
import { verifyAnswer, reviewPassages, sourceFragment } from '../../public_src/next/index.js';
import { retrieveCandidates } from './reference/retriever.mjs';

const {values} = parseArgs({options:{assets:{type:'string'},out:{type:'string'}}});
const cases=loadCases('external',values.assets);
const rows=[];
for(const {input,gold,group} of cases) {
  const report=await verifyAnswer({documents:input.documents,claims:[{text:input.claim}]});
  assert.equal(report.claims[0].evidence.length,0,'Revisit protocol when local verifications change');
  const rank = method => reviewPassages(report,'c1',{limit:5,method});
  const bm=rank('bm25'), olfi=rank('olfi');
  assert.equal(olfi.fallback,null);
  assert.equal(bm.selection.considered,report.fragments.length);
  assert.equal(olfi.selection.considered,report.fragments.length);
  const documents=report.documents.map(d=>({document_id:d.id,text:d.text,
    passages:report.fragments.filter(f=>f.documentId===d.id)
      .map(f=>({passage_id:f.id,start:f.start,end:f.end}))}));
  const reference=mode=>retrieveCandidates({documents,claim:report.claims[0].text,mode,limit:5}).candidates;
  const hybrid=reference('hybrid');
  assert.equal(hybrid.length,olfi.candidates.length);
  for (const [i,c] of olfi.candidates.entries()) {
    const f=sourceFragment(report,c.fragmentId);
    assert.equal(hybrid[i].passage_id,f.id);
    assert.equal(hybrid[i].quote,f.text);
    assert.equal(c.relation,null);
    assert(Math.abs(c.score-hybrid[i].score)<1e-10);
  }
  rows.push({group,gold: Object.keys(gold.evidence),rationales:gold.rationales,
    bm25:bm.candidates.map(c=>c.fragmentId),
    olfi:olfi.candidates.map(c=>c.fragmentId),
    olfiBM25:reference('bm25').map(c=>c.passage_id)});
}
function aggregates(method,limit,matched) {
  const groups=new Map();
  for(const row of rows) {
    const k=matched?Math.min(limit,row[matched].length,row[method].length):limit;
    const refs = new Set(row[method].slice(0,k));
    const metrics={gold:row.gold.length,returned:refs.size,available:0,
      retrieved:row.gold.filter(id=>refs.has(id)).length,
      coveredRationale:+row.rationales.some(r=>r.every(id=>refs.has(id))),
      hasRationale:+!!row.rationales.length,unannotated:row.gold.length?0:refs.size};
    if (!groups.has(row.group)) groups.set(row.group,[]);
    groups.get(row.group).push(metrics);
  }
  return [...groups.values()].map(combine);
}
const outputs=[];
for(const k of [3,5]) for(const baseline of ['bm25','olfiBM25']) for (const matched of [false,true]) {
  const a=aggregates('olfi',k,matched?baseline:null), b=aggregates(baseline,k,matched?'olfi':null);
  const first=combine(a),second=combine(b);
  delete first.available; delete second.available;
  if (matched) assert.equal(first.returned,second.returned);
  const delta=rates(first).evidenceRecall-rates(second).evidenceRecall;
  const interval=resample(a,b).evidenceRecall;
  outputs.push({baseline,k,matched,olfi:first,reference:second,delta,interval});
}
const result={schema:'tracedocs.review-comparison.v1',dataset:digest(JSON.stringify(cases)),
  scope:'SciFact dev cited abstracts, normalized lines and original review source boundaries',
  cases:cases.length,groups:new Set(rows.map(r=>r.group)).size,bootstrap:bootstrapSpec,outputs};
if (values.out) writeFileSync(values.out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.table(outputs.map(({baseline,k,matched,olfi,reference,delta,interval})=>({
  baseline,k,matched,hits:olfi.retrieved,refHits:reference.retrieved,candidates:olfi.returned,
  refCandidates:reference.returned,pp:(100*delta).toFixed(2),low:(100*interval.low).toFixed(2),high:(100*interval.high).toFixed(2)})));
