import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import Ajv2020 from 'ajv/dist/2020.js';
import { createService } from '../server/service.mjs';
import { selectProfile,maxMessageBytes } from '../server/evaluators/catalog.mjs';
import { configuredJev } from '../server/evaluators/jev.mjs';
import { verifyAnswer } from '../public_src/next/index.js';

const contracts=JSON.parse(await readFile('schemas/tools.json','utf8'));
const ajv=new Ajv2020({strict:false,validateFormats:false});
const planShape=ajv.compile(contracts.estimate_evaluation_cost.outputSchema);
const inputShape=ajv.compile(contracts.verify_answer.inputSchema);
const receiptShape=ajv.compile(contracts.verify_answer.outputSchema);
const principal={principal:'one'};
const input={documents:[{id:'p',name:'Private name',text:'The museum opens on Fridays.'}],
  answer:'The museum opens on Fridays.',mode:'audit'};
const remote={...input,provider:'jev',model:'jev-1.14.0',maxCalls:1};
function success(model=remote.model,tokens=17){
  return Response.json({model,usage:{input_tokens:tokens},answers:{
    verdict:{type:'choice',confidence:.92,choice:'supports',probabilities:{
      supports:.88,contradicts:.04,partial:.03,qualifies:.04,unrelated:.01}},
    prompt_injection:{type:'noul',noul:.03}}});
}
function service(t,options={}){
  const child=createService({apiKey:'operator-fixture',jevCeiling:30,requester:async()=>success(),...options});
  t.after(()=>child.close());
  return child;
}
async function prepare(server,args=remote){
  const work=await server.execute('estimate_evaluation_cost',args,principal);
  assert(planShape(work),JSON.stringify(planShape.errors));
  const consent={...args,acceptedPlan:work.proposal.planId,idempotencyKey:randomUUID()};
  assert(inputShape(consent),JSON.stringify(inputShape.errors));
  return {work,consent};
}

test('legacy shapes and review paths do not acquire a provider or receipt implicitly',async t=>{
  let sent=0;
  const s=service(t,{requester:async()=>{sent++;return success();}});
  assert(!('proposal' in await s.execute('estimate_evaluation_cost',input,principal)));
  const old=await s.execute('verify_answer',input,principal);
  assert(!('runReceipt' in old));
  const local={...input,provider:'local',model:'local-rules-1.1'};
  const {work,consent}=await prepare(s,local);
  assert.equal(work.proposal.remoteCallCeiling,0);
  assert.deepEqual(work.proposal.documentTransmission,[]);
  const report=await s.execute('verify_answer',consent,principal);
  assert.equal(report.auditId,old.auditId);
  assert.equal(report.runReceipt.auditId,old.auditId);
  assert.equal(report.runReceipt.cost,null);
  assert.equal(report.runReceipt.remoteAttempts,0);
  assert.equal(report.runReceipt.reportedInputTokens,null);
  assert(receiptShape(report),JSON.stringify(receiptShape.errors));
  assert.equal(sent,0);
  const oldJev=await s.execute('verify_answer',{...input,provider:'jev',maxCalls:1},principal);
  assert.equal(oldJev.provider.version,'jev-1.14.0/choice-1');
  assert(!('runReceipt' in oldJev));
  assert.equal(sent,1);
});

test('plan binds content, date, revision, mode, budget and retention before any dispatch',async t=>{
  let sent=0;
  const s=service(t,{requester:async(url,options)=>{
    sent++;
    assert.equal(url,'https://api.typesafe.ai/v1/systemone');
    assert.equal(options.redirect,'error');
    const payload=JSON.parse(options.body);
    assert.deepEqual(payload.state,{assertion:input.answer,passage:input.documents[0].text});
    assert.doesNotMatch(options.body,/Private name|operator-fixture|idempotency|acceptedPlan/);
    return success();
  }});
  const {work,consent}=await prepare(s);
  assert.equal(sent,0);
  assert.doesNotMatch(JSON.stringify(work),/museum|Private name|operator-fixture/);
  assert.equal(work.proposal.profile.calibrated,false);
  assert.equal(work.proposal.profile.credentialMode,'operator');
  assert.equal(work.proposal.profile.recipient,'api.typesafe.ai');
  assert.deepEqual(work.proposal.documentTransmission,['assertion','extracted_passage']);
  assert.equal(work.proposal.automaticFallback,false);
  assert.equal(work.proposal.retentionMinutes,0);
  for(const change of [{documents:[{...input.documents[0],text:'Monday.'}]},{answer:'A new answer.'},
    {maxCalls:2},{asOf:'2025-01-03'},{model:'jev-1.16.0'},{mode:'balanced'},{retain:true}]){
    await assert.rejects(s.execute('verify_answer',{...consent,...change},principal),/PLAN_MISMATCH/);
  }
  assert.equal(sent,0);
  const r=await s.execute('verify_answer',consent,principal);
  assert.equal(sent,1);
  assert.equal(r.claims[0].status,'SUPPORTED');
  assert.equal(r.runReceipt.planId,work.proposal.planId);
  assert.equal(r.runReceipt.reportedInputTokens,17);
  assert.equal(r.runReceipt.remoteAttempts,1);
  assert.equal(r.runReceipt.cost,null);
  assert.equal(r.runReceipt.complete,true);
  assert.deepEqual(r.runReceipt.outcomes,[{code:'OK',count:1}]);
  assert(!JSON.stringify(r).includes(consent.idempotencyKey));
  assert.doesNotMatch(JSON.stringify(r),/operator-fixture|Private name/);
  assert(receiptShape(r),JSON.stringify(receiptShape.errors));
});

test('mismatched selectors, arbitrary gateways and incomplete acceptance are not executable',async t=>{
  let sent=0;
  const s=service(t,{requester:async()=>{sent++;return success();}});
  const {consent}=await prepare(s);
  for(const change of [{provider:'local'},{provider:'openai'},{provider:'gateway'},{model:'jev-latest'},
    {apiKey:'secret'},{url:'https://example.invalid'},{maxCalls:0},{maxCalls:121}]){
    const args={...consent,...change};
    assert.equal(inputShape(args),false);
    await assert.rejects(s.execute('verify_answer',args,principal));
  }
  for(const omit of ['model','maxCalls','idempotencyKey','acceptedPlan']){
    const args={...consent};delete args[omit];
    assert.equal(inputShape(args),false);
    await assert.rejects(s.execute('verify_answer',args,principal));
  }
  const preview=await prepare(s,{...remote,model:'jev-1.16.0'});
  assert.equal(preview.work.proposal.status,'PREVIEW_DISABLED');
  await assert.rejects(s.execute('verify_answer',preview.consent,principal),/PREVIEW_DISABLED/);
  assert.equal(sent,0);
});

test('duplicate submissions race safely, attempts are local to the configured instance',async t=>{
  let sent=0;
  const create=(key,model)=>service(t,{apiKey:key,jevCeiling:4,allowJevPreview:true,
    requester:async(_,opts)=>{
      assert.equal(opts.headers.authorization,'Bearer '+key);
      assert.equal(JSON.parse(opts.body).model,model);
      sent++;
      return success(model);
    }});
  const s=create('one-key','jev-1.14.0');
  const other=create('second-key','jev-1.16.0');
  const {consent}=await prepare(s);
  const preview=await prepare(other,{...remote,model:'jev-1.16.0'});
  const results=await Promise.allSettled([s.execute('verify_answer',consent,principal),
    s.execute('verify_answer',consent,principal),
    s.execute('verify_answer',consent,{principal:'two'}),
    other.execute('verify_answer',preview.consent,principal)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,3);
  assert.match(results.find(r=>r.status==='rejected').reason.message,/DUPLICATE_REQUEST/);
  assert.equal(results[3].value.provider.version,'jev-1.16.0/choice-1');
  assert.equal(sent,3);
  assert.doesNotMatch(JSON.stringify(results),/one-key|second-key/);
});

test('upstream failures are counted and never fall back, echo content or refund attempts',async t=>{
  for(const [code,requester] of [
    ['RATE_LIMITED',async()=>new Response('private failure',{status:429})],
    ['RATE_LIMITED',async()=>new Response('',{status:529})],
    ['UNAVAILABLE',async()=>{throw new Error('operator-fixture private failure');}],
    ['INVALID_RESPONSE',async()=>new Response('{"partial":')],
    ['INVALID_RESPONSE',async()=>success('jev-1.16.0')],
    ['INVALID_RESPONSE',async()=>success(remote.model,20000000)],
    ['INVALID_RESPONSE',async()=>new Response('x'.repeat(maxMessageBytes+1))],
    ['INVALID_RESPONSE',async()=>new Response('small',{headers:{'content-length':String(maxMessageBytes+1)}})]
  ]){
    const s=service(t,{requester,jevCeiling:1});
    const {consent}=await prepare(s);
    const r=await s.execute('verify_answer',consent,principal);
    assert.equal(r.claims[0].status,'EVALUATION_INCOMPLETE');
    assert.deepEqual(r.runReceipt.outcomes,[{code,count:1}]);
    assert.equal(r.runReceipt.failures,1);
    assert.equal(r.runReceipt.reportedInputTokens,null);
    assert.equal(r.runReceipt.unexaminedPairs,1);
    assert.doesNotMatch(JSON.stringify(r),/operator-fixture|private failure/);
    await assert.rejects(s.execute('verify_answer',{...consent,idempotencyKey:randomUUID()},principal),/EXHAUSTED/);
  }
});

test('a timed-out provider and an explicit cancellation remain observable without retrying',async()=>{
  for(const cancel of [false,true]){
    const controller=new AbortController(),counts=new Map();
    const provider=configuredJev({apiKey:'fixture',profile:selectProfile(remote),counts,attempt(){},
      requester:async(_,options)=>new Promise((resolve,reject)=>{
        options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true});
        if(cancel)queueMicrotask(()=>controller.abort());
      })});
    const run=verifyAnswer({...input,provider,maxCalls:1,timeoutMs:cancel?2000:20,signal:controller.signal});
    if(cancel)await assert.rejects(run,/abort/i);
    else assert.equal((await run).claims[0].status,'EVALUATION_INCOMPLETE');
    assert.deepEqual([...counts],[[cancel?'CANCELLED':'TIMEOUT',1]]);
  }
});

test('a pinned profile marks skipped passages, including fast discovery, as incomplete',async t=>{
  const s=service(t);
  const args={...remote,documents:[{...input.documents[0],text:Array(25).fill('Another sentence.').join('\n')}],
    mode:'fast',maxCalls:1};
  const {work,consent}=await prepare(s,args);
  assert.equal(work.proposal.remoteCallCeiling,1);
  assert.equal(work.proposal.maySkipPairs,true);
  assert(work.proposal.documentTransmission.includes('grouped_previews'));
  const r=await s.execute('verify_answer',consent,principal);
  assert.equal(r.runReceipt.complete,false);
  assert.equal(r.claims[0].status,'EVALUATION_INCOMPLETE');
  assert.equal(r.runReceipt.unexaminedPairs,25);
  assert.equal(r.runReceipt.remoteAttempts,1);
});

test('a plan without eligible sources must not report a completed factual evaluation',async t=>{
  const s=service(t);
  const scoped={...input,model:'local-rules-1.1',asOf:'2025-01-01',
    documents:[{...input.documents[0],validFrom:'2025-02-01'}]};
  const {work,consent}=await prepare(s,scoped);
  assert.equal(work.proposal.callCeiling,0);
  const r=await s.execute('verify_answer',consent,principal);
  assert.equal(r.runReceipt.complete,false);
  assert.equal(r.runReceipt.attempts,0);
  assert.equal(r.claims[0].status,'EVALUATION_INCOMPLETE');
});
