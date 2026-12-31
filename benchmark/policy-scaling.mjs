// Compare full policy runs to two independent, uncached audits. These are
// engineering controls with known locations. They do not measure semantic
// generalization. Baseline timing excludes the additional product work.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { readFile,mkdtemp,cp,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reviewPolicyChange } from '../public_src/next/impact.js';
import { limits,verifyAnswer } from '../public_src/next/index.js';
import { example } from '../public_src/web/example.js';

const {values}=parseArgs({options:{
  repetitions:{type:'string',default:'5'},child:{type:'string'},output:{type:'string'}
}});
const repetitions=Number(values.repetitions);
assert(Number.isInteger(repetitions)&&repetitions>=1&&repetitions<=30);
const cases=['demo-en','demo-es','middle','revision','batch','repeated'];
// Build two temporary replicas of the same review code. This keeps the
// ablation out of the public interface and the release package. Fail if the
// hooks drift. Never accept an external module or write to the source tree.
async function variant(root,name){
  const dir=join(root,name);
  await cp(new URL('../public_src/next/',import.meta.url),dir,{recursive:true});
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  const path=join(dir,name==='off'?'impact.js':'execution.js');
  let code=await readFile(path,'utf8');
  function change(from,to){
    assert.equal(code.split(from).length,2,'Update the cache ablation for '+name);
    code=code.replace(from,to);
  }
  if(name==='off')change('const cache=createEvaluationCache(impactLimits.pairsPerVersion);','const cache=undefined;');
  else{
    // Reconstruct the original key encoding and clone operations. Retain all
    // other behavior so both implementations see the same inputs and policy.
    change('copyJudgment(result));','structuredClone(result));');
    change('copyJudgment(storage.data.get(key))','structuredClone(storage.data.get(key))');
    change("    const scope = storage && provider.cacheScope === 'text'\n"+
      "      ? JSON.stringify([storage.providers.get(provider), identity.id, identity.version, stage, claim.text]) : null;",'');
    change('stage, scope) {','stage) {');
    change('list[i], stage, scope);','list[i], stage);');
    change('const key = scope && scope + fragment.text;',
      "const key = storage && provider.cacheScope === 'text'\n"+
      "      ? JSON.stringify([storage.providers.get(provider), identity.id, identity.version, stage, claim.text, fragment.text]) : null;");
  }
  await writeFile(path,code);
  return (await import(pathToFileURL(join(dir,'impact.js')))).reviewPolicyChange;
}
function findings(r){
  const {reviewId,before,after,...common}=r;
  function semantic({calls,reused,...v}){return v;}
  return {...common,before:semantic(before),after:semantic(after)};
}
function fixture(name){
  if(name.startsWith('demo-'))return {input:example(name.slice(-2)),gold:[]};
  const claims=name==='batch'?Array.from({length:100},(_,i)=>'Lease '+String.fromCharCode(65+Math.floor(i/10),65+i%10)+' lasts 12 months.'):
    ['Records expire after 20 days.','The certificate is valid for 18 months.',
      'The permit lasts 60 days.','The benefit is capped at 200 euros.','The waiting period is 7 days.'];
  const n=20000/claims.length;
  const before=Array.from({length:n},(_,i)=>name==='repeated'?'Reference notes apply.':'Reference note for item '+i+'.');
  const indices=claims.map((_,i)=>Math.floor(n/2)-Math.floor(claims.length/2)+i);
  indices.forEach((at,i)=>{before[at]=claims[i];});
  const after=before.map((line,i)=>name==='revision' && i%4===0 && !indices.includes(i)?'Revised note for item '+i+'.':line);
  const mid=Math.floor(claims.length/2);
  after[indices[mid]]=claims[mid].replace(/\d+/u,'31');
  const input={before:{name:'First',text:before.join('\n')},after:{name:'Second',text:after.join('\n')},
    claims:claims.map((text,i)=>({text,citations:['policy:'+(indices[i]+1)]}))};
  return {input,gold:indices.map(i=>i+1)};
}
async function independent(input){
  const ids={},calls={},covered={};
  for(const name of ['before','after']){
    ids[name]=[];calls[name]=0;covered[name]=0;
    for(let i=0;i<input.claims.length;i+=limits.claims){
      const claims=input.claims.slice(i,i+limits.claims).map(c=>typeof c==='string'?{text:c}:c);
      const audit=await verifyAnswer({documents:[{...input[name],id:'policy'}],mode:'audit',
        claims,asOf:input[name+'Date']??null});
      assert.equal(audit.coverage.complete,true);
      assert.equal(audit.metrics.cacheHits,0);
      ids[name].push(audit.auditId);
      calls[name]+=audit.metrics.calls;
      covered[name]+=audit.coverage.evaluated;
    }
  }
  return {ids,calls,covered};
}
function elapsed(fn){
  const t0=performance.now();
  return fn().then(value=>[value,Math.round((performance.now()-t0)*100)/100]);
}
function durations(ms){
  const sorted=[...ms].sort((a,b)=>a-b);
  const rank=q=>sorted[Math.ceil(q*sorted.length)-1];
  return {samples:ms,p50:rank(.5),p95:rank(.95)};
}
async function measure(name,root){
  let networkAttempts=0;
  globalThis.fetch=async()=>{networkAttempts++;throw new Error('Offline');};
  const {input,gold}=fixture(name);
  const off=await variant(root,'off'),original=await variant(root,'original');
  const control=[],native=[],noReuse=[],fieldCopy=[];
  let row;
  for(let i=0;i<repetitions;i++){
    let cold,warm,plain,fast;
    const runCold=async()=>{const [r,ms]=await elapsed(()=>independent(input));cold=r;control.push(ms);};
    const runWarm=async()=>{const [r,ms]=await elapsed(()=>original(input));warm=r;native.push(ms);};
    const a=async()=>{const [r,ms]=await elapsed(()=>off(input));plain=r;noReuse.push(ms);};
    const b=async()=>{const [r,ms]=await elapsed(()=>reviewPolicyChange(input));fast=r;fieldCopy.push(ms);};
    const jobs=[runCold,runWarm,a,b];
    for(let j=0;j<jobs.length;j++)await jobs[(j+i)%jobs.length]();
    assert.deepEqual(findings(warm),findings(plain));
    assert.deepEqual(warm,fast);
    assert.equal(plain.before.reused+plain.after.reused,0);
    const sides={};
    for(const side of ['before','after']){
      const actual=warm[side];
      assert.deepEqual(actual.audits,cold.ids[side]);
      assert.equal(actual.coverage.evaluated,cold.covered[side]);
      assert.equal(actual.calls+actual.reused,cold.calls[side]);
      assert.equal(actual.coverage.complete,true);
      const hits=gold.reduce((n,line,j)=>n+Number(warm.items[j][side].evidence.some(e=>
        e.line===line && e.quote===input[side].text.slice(e.start,e.end))),0);
      sides[side]={fragments:actual.fragments,characters:actual.characters,checked:actual.coverage.evaluated,
        independentCalls:cold.calls[side],reviewCalls:actual.calls,reused:actual.reused,
        knownLocations:gold.length||null,knownLocationsFound:gold.length?hits:null,identicalAuditIds:true};
    }
    const value={name,reviewId:warm.reviewId,claims:input.claims.length,changes:warm.changes,...sides};
    if(row)assert.deepEqual(value,row);
    row=value;
  }
  assert.equal(networkAttempts,0);
  return {...row,independentAuditsMs:durations(control),fullReviewMs:durations(native),
    noReuseReviewMs:durations(noReuse),fieldCopyReviewMs:durations(fieldCopy),
    identicalWithoutCache:true,identicalWithFieldCopy:true,
    processPeakKiB:process.resourceUsage().maxRSS,networkAttempts,tokens:null,money:null};
}
if(values.child){
  assert(cases.includes(values.child));
  const root=await mkdtemp(join(tmpdir(),'tracedocs-cache-'));
  try{console.log(JSON.stringify(await measure(values.child,root)));}
  finally{await rm(root,{recursive:true,force:true});}
}else{
  const results=[];
  for(const name of cases){
    const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child',name,'--repetitions',String(repetitions)],
      {encoding:'utf8',timeout:600000});
    if(child.status!==0)throw new Error(child.stderr||String(child.error));
    const r=JSON.parse(child.stdout);
    results.push(r);
    console.error(name,r.before.reviewCalls+r.after.reviewCalls,'local judgments,',
      r.before.reused+r.after.reused,'reused, p50',r.fullReviewMs.p50,'ms, no cache',r.noReuseReviewMs.p50,
      'ms, field copy',r.fieldCopyReviewMs.p50,'ms');
  }
  const bytes=JSON.stringify({schema:'tracedocs.policy-scaling.v2',node:process.version,platform:process.platform,
    arch:process.arch,repetitions,results},null,2)+'\n';
  if(values.output)await writeFile(values.output,bytes);
  else process.stdout.write(bytes);
}
