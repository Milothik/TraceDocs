import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {reviewPolicyChange,currentRule,previousRule,transferRule} from '../../public_src/next/impact.js';
import {lineGuard} from './guard.mjs';
const path=name=>new URL(name,import.meta.url);
const samples=(await readFile(path('cases.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
assert.equal(new Set(samples.map(s=>s.id)).size,20);
globalThis.fetch=()=>{throw Error('Network disabled');};
const legacy=process.argv.includes('--legacy');
const first=process.argv.includes('--first');
const rule=legacy?previousRule:first?transferRule:currentRule;
const output=path(legacy?'results.json':first?'results-v4.json':'results-v5.json');
const rows=[],times=[];
let quotes=0;
for(const [i,s] of samples.entries()){
  const a=[s.old,s.control,s.moved,s.stable,s.withdrawn];
  const b=[s.new??(s.language==='es'?'Sin disposición.':'No provision.'),s.control,
    s.language==='es'?'Anexo.':'Appendix.',s.stable,s.moved];
  const before={text:a.join('\n')},after={text:b.join('\n')};
  const claims=a.map((text,j)=>({text,citations:['policy:'+(j+1)]}));
  const start=performance.now();
  const report=await reviewPolicyChange({before,after,claims},{rule});
  const flags=lineGuard({before,after},report).flags;
  times.push(performance.now()-start);
  assert.equal(report.automaticApproval,false);
  for(const [j,item] of report.items.entries()){
    const target=[s.new?1:null,2,5,4,null][j];
    const expected=[s.reason==='equivalent'?'keep':'review','keep','move','keep','review'][j];
    const predicted=item.category==='UNCHANGED'?'keep':item.category==='MOVED'?'move':'review';
    const exact=b[j]===a[j]?'keep':b.includes(a[j])?'move':'review';
    for(const [side,source] of [['before',before],['after',after]]){
      for(const q of [...item[side].evidence,...item[side].context]){
        assert.equal(q.quote,source.text.slice(q.start,q.end));
        assert.equal(q.line,source.text.slice(0,q.start).split('\n').length);
        assert.equal(q.documentId,'policy');
        assert.equal(q.version,report[side].documents[0].version);
        quotes++;
      }
    }
    const lines=[...new Set(item.after.evidence.map(q=>q.line))];
    rows.push({id:s.id,split:i<15?'development':'transfer',line:j+1,target,
      reason:[s.reason,'control','relocation','stable','withdrawn'][j],expected,exact,predicted,
      guarded:flags.some(f=>f.id===item.id)?'review':predicted,category:item.category,lines,complete:item.before.coverage.complete&&item.after.coverage.complete});
  }
}
function score(set,key){
  const count=f=>set.filter(f).length;
  const confusion={};
  for(const r of set){
    const row=confusion[r.expected]??={keep:0,review:0,move:0};
    row[r[key]]++;
  }
  const tp=confusion.review.review;
  const required=count(x=>x.expected==='review'),flagged=count(x=>x[key]==='review');
  return {n:set.length,correct:count(r=>r.expected===r[key]),required,flagged,tp,
    misses:required-tp,falseKeep:count(r=>r.expected!=='keep'&&r[key]==='keep'),
    precision:tp/flagged,recall:tp/required,f1:2*tp/(flagged+required),confusion};
}
const summary={quotes,locations:rows.filter(r=>r.lines.includes(r.target)).length,
  targets:rows.filter(r=>r.target).length,complete:rows.filter(r=>r.complete).length};
for(const split of ['development','transfer','all']){
  const set=rows.filter(r=>r.split===split||split==='all');
  summary[split]={exact:score(set,'exact'),rules:score(set,'predicted'),guarded:score(set,'guarded')};
}
times.sort((a,b)=>a-b);
console.log(JSON.stringify(summary.all),summary.locations,summary.targets,quotes,summary.complete,'p50/p95',times[9],times[18]);
const result=JSON.stringify(legacy?{summary,rows}:{rule,summary,rows},null,2)+'\n';
if(process.argv.includes('--record'))await writeFile(output,result);
else assert.ok(result===await readFile(output,'utf8'),'Industrial regression. Review per-case differences.');
if(process.argv.includes('--strict')&&(summary.all.rules.misses||summary.all.rules.confusion.move.move!==20||summary.complete!==100))process.exitCode=1;
