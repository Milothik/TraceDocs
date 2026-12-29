import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile,writeFile } from 'node:fs/promises';
import { inspectCollection } from '../../public_src/next/source.js';
import { reviewPolicyChange,replayImpact } from '../../public_src/next/impact.js';
import { olfiRank } from '../../public_src/next/olfi.js';
import { dataset } from './fixtures.mjs';
import { buildIndustrialQueue } from '../../experiments/industrial/guard.mjs';

let networkAttempts=0;
globalThis.fetch=async()=>{networkAttempts++;throw Error('offline benchmark');};
const hash=createHash('sha256').update(JSON.stringify(dataset)).digest('hex');
const actions=['keep','review','repair_citation'];
const action=c=>c==='UNCHANGED'?'keep':c==='MOVED'?'repair_citation':'review';
function contains(f,g){return f.documentId===g.documentId && f.text?.includes(g.quote);}
// All-fragment literal comparator. Never approves a clause if the earlier text
// has no unique active occurrence. Cannot judge meaning or governing context.
function literal(claim,collection){
  if(collection.documents.some(d=>d.active&&d.extractionWarnings.includes('PDF_PAGE_WITHOUT_TEXT'))) return 'review';
  const matches=collection.fragments.filter(f=>f.active&&f.text===claim.text);
  return matches.length!==1?'review':matches[0].id===claim.citations[0]?'keep':'repair_citation';
}
const terms=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
// Independent ordinary BM25 baseline; not a semantic adjudicator. Rank every
// active fragment, including zero scores so each arm reads the same count.
function bm25(text,frags){
 const query=[...new Set(terms(text))], docs=frags.map(f=>terms(f.text));
 const avg=docs.reduce((n,t)=>n+t.length,0)/(docs.length||1)||1;
 const idf=new Map(query.map(t=>{const n=docs.filter(d=>d.includes(t)).length;return [t,Math.log1p((docs.length-n+.5)/(n+.5))];}));
 return frags.map((f,i)=>({f,score:query.reduce((v,t)=>{const tf=docs[i].filter(x=>x===t).length;return v+idf.get(t)*tf*2.2/(tf+1.2*(.25+.75*docs[i].length/avg));},0),i}))
  .sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.f);
}
function rank(text,frags){
 const a=olfiRank(text,frags.map((f,position)=>({...f,position})))??[];
 const ids=new Set(a.map(x=>x.f.id));
 return [...a.map(x=>x.f),...frags.filter(f=>!ids.has(f.id))];
}
function evidenceHit(items,refs){return refs.filter(g=>items.some(f=>contains(f,g))).length;}
function rowsFor(side){return [...side.evidence,...side.context].map(q=>({...q,text:q.quote}));}
function metrics(rows,field){
 const matrix=Object.fromEntries(actions.map(g=>[g,Object.fromEntries(actions.map(a=>[a,0]))]));
 for(const row of rows)matrix[row.gold][row[field]]++;
 const tp=matrix.review.review,mandatory=Object.values(matrix.review).reduce((a,b)=>a+b,0), predicted=actions.reduce((n,g)=>n+matrix[g].review,0);
 const precision=predicted?tp/predicted:null,recall=mandatory?tp/mandatory:null;
 return {total:rows.length,correct:actions.reduce((n,a)=>n+matrix[a][a],0),mandatory,missedMandatory:mandatory-tp,reviewPrecision:precision,reviewRecall:recall,reviewF1:precision+recall?2*precision*recall/(precision+recall):null,falseAlarms:matrix.keep.review+matrix.keep.repair_citation,missedRelocations:matrix.repair_citation.keep+matrix.repair_citation.review,confusion:matrix};
}
const rows=[]; let exactSpans=0, movesVerified=0, expectedRanges=0, replayChecks=0, incomplete=0;
const seen=new Set();
const durations=[];
for(const group of dataset){
 assert(!seen.has(group.id)); seen.add(group.id);
 const {input,gold}=group; assert.equal(input.claims.length,gold.length);
 const [before,after]=await Promise.all(['before','after'].map(side=>inspectCollection(input[side].documents,{asOf:input[side+'Date']})));
 const start=performance.now();
 const report=await reviewPolicyChange(input);durations.push(performance.now()-start);
 assert.equal(report.automaticApproval,false);
 assert.equal(report.items.length,gold.length);
 const queue=await buildIndustrialQueue(report);
 assert.equal(queue.automaticApproval,false);
 assert.equal(queue.queueId,(await buildIndustrialQueue(report)).queueId);
 const replay=await replayImpact(input,report);assert.equal(replay.status,'MATCH');replayChecks++;
 for(const [i,g] of gold.entries()){
  const item=report.items[i],claim=input.claims[i];
  assert(actions.includes(g.action));
  for(const [side,collection] of [['before',before],['after',after]]){
   const fragments=collection.fragments.filter(f=>f.active);
   for(const expected of g[side]){
    assert(fragments.some(f=>contains(f,expected)),JSON.stringify({group:group.id,side,expected}));
    expectedRanges++;
   }
   for(const q of [...item[side].evidence,...item[side].context]){
    const source=collection.documents.find(d=>d.id===q.documentId&&d.active&&d.version===q.version);
    assert(source, 'Unknown or inactive source');
    assert.equal(source.text.slice(q.start,q.end),q.quote);
    exactSpans++;
   }
   assert(item[side].context.every(c=>c.relation===null));
  }
  for(const move of item.moves){
   const from=before.fragments.find(f=>f.id===move.from),to=after.fragments.find(f=>f.id===move.to);
   assert(from&&to&&to.active&&from.text===to.text&&to.start===move.start&&to.end===move.end);
   assert.equal(move.requiresReview,true);movesVerified++;
  }
  if(item.category==='INCOMPLETE')incomplete++;
  const ranks={};
  for(const [side,c] of [['before',before],['after',after]]){
   const f=c.fragments.filter(x=>x.active),target=g[side];
   const a=bm25(claim.text,f),b=rank(claim.text,f);assert.equal(a.length,b.length);
   ranks[side]={expected:target.length,visibleHits:evidenceHit(rowsFor(item[side]),target),available:f.length,at:{}};
   for(const k of [1,3,5])ranks[side].at[k]={budget:Math.min(k,f.length),bm25:evidenceHit(a.slice(0,k),target),olfi:evidenceHit(b.slice(0,k),target)};
  }
  rows.push({id:g.id,group:group.id,language:group.language,split:group.split,gold:g.action,severity:g.severity,rationale:g.rationale,native:action(item.category),category:item.category,guard:queue.items[i].action,guardReason:queue.items[i].reason,literal:literal(claim,after),ranks,reviewId:report.reviewId});
 }
}
assert.equal(networkAttempts,0);
function summarize(rs){
 const out={native:metrics(rs,'native'),literal:metrics(rs,'literal'),guard:metrics(rs,'guard'),retrieval:{}};
 for(const side of ['before','after']){
  const ranks=rs.map(r=>r.ranks[side]);out.retrieval[side]={expected:ranks.reduce((a,b)=>a+b.expected,0),visibleHits:ranks.reduce((a,b)=>a+b.visibleHits,0),at:{}};
  for(const k of [1,3,5])out.retrieval[side].at[k]=Object.fromEntries(['budget','bm25','olfi'].map(key=>[key,ranks.reduce((a,b)=>a+b.at[k][key],0)]));
 }
 return out;
}
const result={schema:'tracedocs.industrial-development.v1',datasetHash:hash,groups:dataset.length,cases:rows.length,networkAttempts,exactSpans,movesVerified,expectedRanges,replayChecks,incomplete,all:summarize(rows),development:summarize(rows.filter(r=>r.split==='development')),transfer:summarize(rows.filter(r=>r.split==='transfer')),rows};
const file=new URL('./results.json',import.meta.url);
if(process.argv.includes('--write'))await writeFile(file,JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(result,JSON.parse(await readFile(file)),'Frozen industrial benchmark changed; inspect first');
console.log(JSON.stringify({datasetHash:hash,groups:dataset.length,cases:rows.length,networkAttempts,exactSpans,movesVerified,expectedRanges,replayChecks,incomplete,all:result.all,development:result.development.native,transfer:result.transfer.native},null,2));
console.table(rows.filter(r=>r.native!==r.gold).map(r=>({id:r.id,category:r.category,actual:r.native,expected:r.gold})));
const sorted=durations.toSorted((a,b)=>a-b);console.log('Native first-pass timing (ms, not frozen):', {p50:sorted[Math.ceil(sorted.length*.5)-1],p95:sorted[Math.ceil(sorted.length*.95)-1]});
if(process.argv.includes('--strict'))assert.equal(result.all.native.missedMandatory+result.all.native.missedRelocations,0,'Industrial gate RED: unresolved mandatory review/citation misses');
