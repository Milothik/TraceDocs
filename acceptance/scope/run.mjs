import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewPolicyChange} from '../../public_src/next/impact.js';
import {inspectCollection} from '../../public_src/next/source.js';

const path=name=>new URL(name,import.meta.url);
const args=process.argv.slice(2);
const split=args.includes('--transfer')?'transfer':'development';
const methods=args.includes('--baseline')?['literal','context-review/3']:['literal','context-review/3','context-review/4'];
globalThis.fetch=()=>{throw new Error('Offline run only');};
for(const entry of (await readFile(path('SHA256SUMS'),'utf8')).trim().split('\n')){
  const [digest,file]=entry.split('  ');
  assert.equal(createHash('sha256').update(await readFile(path(file))).digest('hex'),digest,file);
}
const retest=args.includes('--retest');
if(retest)methods.push('context-review/5');
const cases=(await import('./'+split+'.mjs'))[split];
assert.equal(new Set(cases.map(s=>s.id)).size,cases.length);

function literal({claims},after){
  const [claim]=claims;
  const matches=after.fragments.filter(f=>f.active&&f.documentId==='policy'&&f.text===claim.text);
  const target=matches.length===1?matches[0].id:null;
  return {action:target?(claim.citations.includes(target)?'keep':'move'):'review',destinations:target?[target]:[]};
}
function verify(q,snapshot){
  const f=snapshot.fragments.find(x=>x.id===q.fragmentId);
  assert(f?.active&&q.version===f.version&&q.documentId===f.documentId);
  for(const key of ['line','section','paragraph','page'])assert.equal(q[key],f[key]);
  assert(q.start>=f.start&&q.end<=f.end&&q.start<q.end);
  assert.equal(q.quote,f.text.slice(q.start-f.start,q.end-f.start));
}
async function audit(input,snapshots,rule){
  const report=await reviewPolicyChange(input,{rule});
  assert.equal(report.rule,rule);
  assert.equal(report.automaticApproval,false);
  const [item]=report.items;
  let pairs=0,quotes=0;
  for(const key of ['before','after']){
    const snapshot=snapshots[key];
    const expected=snapshot.fragments.filter(f=>f.active).length;
    const {coverage,evidence,context}=item[key];
    assert(coverage.complete&&coverage.evaluated===expected&&coverage.total===expected);
    assert(context.every(q=>q.relation===null));
    for(const q of [...evidence,...context])verify(q,snapshot);
    pairs+=expected;
    quotes+=context.length+evidence.length;
  }
  const action=item.category==='UNCHANGED'?'keep':item.category==='MOVED'?'move':'review';
  const destinations=action==='move'?item.moves.map(m=>m.to):
    [...item.after.context,...item.after.evidence].map(e=>e.fragmentId);
  for(const m of item.moves)assert(item.after.evidence.some(e=>e.fragmentId===m.to&&e.start===m.start&&e.end===m.end));
  return {action,category:item.category,destinations:[...new Set(destinations)],pairs,quotes};
}
const timings=Object.fromEntries(methods.map(m=>[m,[]]));
const rows=[];
for(const [i,{input,id,lang,action:gold,location}] of cases.entries()){
  const snapshots={};
  for(const side of ['before','after'])snapshots[side]=await inspectCollection(input[side].documents,{asOf:input[side+'Date']});
  assert(snapshots.before.fragments.some(f=>f.id===input.claims[0].citations[0]&&f.text===input.claims[0].text));
  if(location)assert(snapshots.after.fragments.some(f=>f.active&&f.id===location),id);
  const results={};
  for(const method of (i%2?methods.toReversed():methods)){
    const start=performance.now();
    results[method]=method==='literal'?literal(input,snapshots.after):await audit(input,snapshots,method);
    timings[method].push(performance.now()-start);
  }
  rows.push({id,lang,gold,location,...Object.fromEntries(methods.map(k=>[k,results[k]]))});
}
const summary={};
for(const method of methods){
  const n=fn=>rows.filter(r=>fn(r,r[method])).length;
  const required=n(r=>r.gold==='review'),reviewed=n((r,x)=>x.action==='review');
  const found=n((r,x)=>r.gold==='review'&&x.action==='review');
  const ratio=(num,den)=>den?Number((num/den).toFixed(4)):null;
  const sum=key=>rows.reduce((s,r)=>s+r[method][key],0);
  summary[method]={total:rows.length,correct:n((r,x)=>x.action===r.gold),required,reviewed,found,
    missed:required-found,missedMoves:n((r,x)=>r.gold==='move'&&x.action!=='move'),
    falseKeep:n((r,x)=>r.gold!=='keep'&&x.action==='keep'),
    falseAlarm:n((r,x)=>r.gold==='keep'&&x.action!=='keep'),
    precision:ratio(found,reviewed),recall:ratio(found,required),f1:ratio(2*found,reviewed+required),
    targets:n(r=>r.location),located:n((r,x)=>r.location&&x.action===r.gold&&x.destinations.includes(r.location)),
    ...(method==='literal'?{}:{evaluated:sum('pairs'),checkedExcerpts:sum('quotes')})};
  const ms=timings[method].sort((a,b)=>a-b);
  console.log(method,'p50 and p95 in ms',...[0.5,0.95].map(p=>ms[Math.ceil(p*ms.length)-1].toFixed(3)));
}
console.log(split,JSON.stringify(summary));
const key=methods.at(-1),score=summary[key];
for(const r of rows){
  const x=r[key];
  if(r.gold!==x.action||r.location&&!x.destinations.includes(r.location))
    console.log(r.id,'expected',r.gold,r.location??'', 'observed',x.category,x.destinations);
}
if(!args.includes('--baseline')){
  const body=JSON.stringify({split,summary,rows},null,2)+'\n';
  const output=path((retest?'results-v5-':'results-')+split+'.json');
  if(args.includes('--record'))await writeFile(output,body);
  else assert.equal(body===await readFile(output,'utf8'),true,'Review changed results before updating the snapshot');
}
if(args.includes('--strict')&&(score.missed||score.missedMoves||score.located!==score.targets))process.exitCode=1;
