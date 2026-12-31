import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../server/service.mjs';
import { createNextHTTP } from '../server/http.mjs';

const data = { documents: [{ id:'d', name:'Terms', text:'The deadline is 90 days.\nPrivate unrelated notes.' }],
  answer:'The deadline is 30 days. [d:1]', retain:true };
const u = {principal:'one'};
test('bounded retained reports have principal isolation, deletion and absolute expiry',async t=>{
  let time=0;
  const s=createService({now:()=>time});
  t.after(()=>s.close());
  const r=await s.execute('verify_answer',data,u);
  assert(!JSON.stringify(r).includes('Private unrelated notes'));
  assert.equal(r.claims[0].status,'CONTRADICTED');
  assert.equal(r.claims[0].citationChecks[0].status,'CONTRADICTED');
  const doc={handle:r.handle,fragmentId:'d:1'};
  await assert.rejects(s.execute('get_source_fragment',doc,{principal:'two'}),/UNAVAILABLE/);
  assert.equal((await s.execute('get_source_fragment',doc,u)).text,'The deadline is 90 days.');
  assert.throws(()=>s.exportAudit(doc.handle,'two'),/UNAVAILABLE/);
  const a=s.exportAudit(doc.handle,'one');
  a.documents[0].text='corrupted copy';
  assert.equal(s.exportAudit(doc.handle,'one').documents[0].text,data.documents[0].text);
  const trace={handle:r.handle,section:'trace',limit:1};
  assert.equal((await s.execute('read_audit',trace,u)).next,1);
  assert.equal((await s.execute('read_audit',{...trace,offset:1},u)).next,null);
  time=15*60*1000;
  await assert.rejects(s.execute('get_source_fragment',doc,u),/UNAVAILABLE/);
  const {handle}=await s.execute('verify_answer',data,u);
  await s.execute('forget_audit',{handle},u);
  assert.throws(()=>s.exportAudit(handle,'one'),/UNAVAILABLE/);
  assert.equal((await s.execute('verify_answer',{...data,retain:false},u)).handle,null);
});

test('server filters document metadata, opts out of remote calls, validates every input',async t=>{
  let network=0;
  const s=createService({apiKey:'fixture',requester:()=>network++});
  t.after(()=>s.close());
  const inspect=await s.execute('inspect_collection',{documents:data.documents},u);
  assert.equal(inspect.fragments.length,2);
  assert(!JSON.stringify(inspect).includes('Private unrelated notes'));
  const estimate=await s.execute('estimate_evaluation_cost',{documents:data.documents,answer:data.answer},u);
  assert.equal(estimate.pairs,2);
  await assert.rejects(s.execute('verify_answer',{...data,provider:'jev',maxCalls:1},u),/JEV_DISABLED/);
  await assert.rejects(s.execute('verify_answer',{...data,secret:'invalid'},u),/INVALID_INPUT/);
  assert.equal(network,0);
});

test('upstream attempts consume process budget even on failure and no input is reflected in errors',async t=>{
  let attempts=0;
  const s=createService({apiKey:'fixture',jevCeiling:2,requester:async()=>{attempts++;throw new Error('confidential');}});
  t.after(()=>s.close());
  const args={...data,provider:'jev',maxCalls:2};
  const r=await s.execute('verify_answer',args,u);
  assert.equal(r.claims[0].status,'EVALUATION_INCOMPLETE');
  assert(!JSON.stringify(r).includes('confidential'));
  await assert.rejects(s.execute('verify_answer',args,u),/EXHAUSTED/);
  assert.equal(attempts,2);
});

test('HTTP origin and credential gates, typed NDJSON progress, JSON and annotation export',async t=>{
  const h=createNextHTTP(),secret='fixture-'.repeat(6),secure=createNextHTTP({token:secret});
  t.after(async()=>{await h.close();await secure.close();});
  const req=(headers={},op='verify_answer',body=data)=>new Request('http://localhost/api/next/'+op,{
    method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)
  });
  const peer='127.0.0.1';
  assert.equal((await h.fetch(req({origin:'https://elsewhere.test'}),peer)).status,403);
  assert.equal((await h.fetch(req(),'192.0.2.1')).status,403);
  assert.equal((await secure.fetch(req(),peer)).status,401);
  assert.equal((await secure.fetch(req({authorization:'Bearer '+secret}),peer)).status,200);
  const nd=await h.fetch(req({accept:'application/x-ndjson'}),peer);
  const rows=(await nd.text()).trim().split('\n').map(l=>JSON.parse(l));
  assert.equal(rows[0].type,'progress');
  const {handle}=rows.at(-1).output;
  const report=await (await h.fetch(req({},'export_audit',{handle}),peer)).json();
  assert.equal(report.schema,'tracedocs.audit.v1');
  const annotations=await (await h.fetch(req({},'export_audit',{handle,format:'annotations'}),peer)).json();
  assert.equal(annotations.length,1);
  const receipt=await (await h.fetch(req({},'export_audit',{handle,format:'receipt',claimId:'c1'}),peer)).json();
  assert.equal(receipt.schema,'tracedocs.receipt.v1');
  assert.equal(receipt.claim.id,'c1');
  assert.equal(receipt.auditId,report.auditId);
  assert(!('text' in receipt.documents[0]));
  assert.equal((await h.fetch(req({},'export_audit',{handle,format:'receipt',claimId:'bogus'}),peer)).status,400);
});

test('post-audit shortlist never becomes evidence and requires an authorized claim reference',async t=>{
  const service=createService();t.after(()=>service.close());
  const r=await service.execute('verify_answer',{...data,answer:'The deadline has changed.'},u);
  const request={handle:r.handle,section:'review',ranking:'olfi',reviewLimit:5,claimId:'c1'};
  const out=await service.execute('read_audit',request,u);
  assert.equal(out.review.adjudication,'NOT_EVALUATED');
  assert.equal(out.review.method,'olfi');
  assert.equal(out.items[0].fragmentId,'d:1');
  assert.equal(out.items[0].relation,null);
  assert(!JSON.stringify(out).includes('Private unrelated notes'));
  assert.equal(service.exportAudit(r.handle,'one').claims[0].evidence.length,0);
  await assert.rejects(service.execute('read_audit',{...request,claimId:undefined},u),/CLAIM_REQUIRED/);
  await assert.rejects(service.execute('read_audit',{...request,section:'trace'},u),/NOT_APPLICABLE/);
  await assert.rejects(service.execute('read_audit',request,{principal:'someone_else'}),/UNAVAILABLE/);
});
