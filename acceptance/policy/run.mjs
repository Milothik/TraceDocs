import { readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { reviewPolicyChange,currentRule,previousRule,transferRule } from '../../public_src/next/impact.js';
import { challenges,transfer } from './challenges.mjs';

const legacy=process.argv.includes('--legacy');
const first=process.argv.includes('--first');
const rule=legacy?previousRule:first?transferRule:currentRule;
let attempts=0;
globalThis.fetch=async()=>{attempts++;throw new Error('Offline test');};
const bytes=await readFile(new URL('./olfi.jsonl',import.meta.url));
const fixtureHash=createHash('sha256').update(bytes).digest('hex');
assert.equal(fixtureHash,'3a58bf0c4577e82a81687b71622b4093f3c1d359064de67115b86c6d8da10e0f');
const cases=bytes.toString().trim().split('\n').map(JSON.parse);
function action(category){
  return category==='UNCHANGED'?'keep':category==='MOVED'?'repair_citation':'review';
}
function proxy(side){
  if(side.status!=='SUPPORTED'||!side.coverage.complete||side.reasons.includes('UNTRUSTED_INSTRUCTION_SIGNAL')) return 'review';
  return side.citations.some(c=>c.status!=='VALID')?'repair_citation':'keep';
}
async function run(inputs){
  const cases=[];
  for(const sample of inputs){
    const {id,language,before,after,claim,gold}=sample;
    const input={before:{documents:before.documents},after:{documents:after.documents},
      beforeDate:before.asOf,afterDate:after.asOf,claims:[claim]};
    const report=await reviewPolicyChange(input,{rule});
    const item=report.items[0];
    assert.equal(report.automaticApproval,false);
    for(const side of ['before','after']){
      const rows=item[side];
      for(const q of [...rows.evidence,...rows.context]){
        const source=input[side].documents.find(d=>d.id===q.documentId);
        assert.equal(q.quote,source.text.slice(q.start,q.end));
        assert(report[side].documents.some(d=>d.active&&d.id===q.documentId&&d.version===q.version));
      }
      assert(rows.context.every(c=>c.relation===null));
    }
    const {category}=item;
    cases.push({id,language,expected:gold.action,proxy:proxy(item.after),category,actual:action(category),
      before:item.before.status,after:item.after.status,reviewId:report.reviewId});
  }
  function metrics(field){
    const count=f=>cases.filter(c=>f(c.expected,c[field])).length;
    return {correct:count((g,a)=>g===a),total:cases.length,
      reviews:count(g=>g==='review'),missedReview:count((g,a)=>g==='review'&&a!=='review'),
      keep:count(g=>g==='keep'),falseAlarms:count((g,a)=>g==='keep'&&a!=='keep'),
      relocations:count(g=>g==='repair_citation'),missedRelocations:count((g,a)=>g==='repair_citation'&&a!==g)};
  }
  return {proxy:metrics('proxy'),impact:metrics('actual'),cases};
}
const result={schema:'tracedocs.policy-development.v1',fixtureHash,
  olfi:await run(cases),challenge:await run(challenges),transfer:await run(transfer),networkAttempts:attempts};
assert.equal(attempts,0);
for(const [set,{impact,cases}] of Object.entries({olfi:result.olfi,challenge:result.challenge,transfer:result.transfer})){
  console.log(set,impact);
  console.table(cases.filter(c=>c.expected!==c.actual).map(({id,category,actual,expected})=>({id,category,actual,expected})));
}
if(!legacy)result.rule=rule;
const file=new URL(legacy?'./results.json':first?'./results-v4.json':'./results-v5.json',import.meta.url);
if(process.argv.includes('--write')) await writeFile(file,JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(result,JSON.parse(await readFile(file)),'Development results changed. Inspect before updating.');
if(process.argv.includes('--strict')) for(const suite of [result.olfi,result.challenge,result.transfer]) {
  assert.equal(suite.impact.missedReview+suite.impact.missedRelocations,0,'Review or citation misses unresolved');
}
