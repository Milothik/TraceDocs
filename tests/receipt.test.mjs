import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyAnswer, makeReceipt, verifyReceipt, replayAudit, createEvaluationCache } from '../public_src/next/index.js';
import { canonical } from '../public_src/next/receipt.js';
import { sha256 } from '../public_src/next/source.js';

const assertion = 'Access is allowed.';
const input = { answer: assertion + ' [a:2]\nAnother claim.', documents: [
  { id: 'a', name: 'Private filename', text: '🔑 Secret.\n' + assertion, extractor: 'fixture/1',
    spans: [{ start: 11, end: 29, page: 2 }], sha256: 'c'.repeat(64), warnings: ['TEST'] },
  { id: 'b', name: 'Different file', text: 'Do not export this text.', derivedFrom: ['a'] }
]};
const roundtrip = obj => JSON.parse(JSON.stringify(obj));
const redigest = async ({digest, ...payload}) => ({...payload, digest: await sha256(canonical(payload))});

test('one claim travels with checked UTF-16 quotes and no unrelated document or answer text', async () => {
  const report = await verifyAnswer(input);
  const a = roundtrip(await makeReceipt(report,'c1'));
  const b = await makeReceipt(roundtrip(report),'c1');
  assert.equal(a.digest,b.digest);
  assert.equal(a.claim.evidence[0].page,2);
  assert.equal(a.claim.evidence[0].start,11);
  assert.doesNotMatch(JSON.stringify(a), /Secret|Another claim|Do not export|Private filename/);
  const unchecked = await verifyReceipt(a);
  assert.equal(unchecked.sourcesComplete,false);
  assert.equal(unchecked.evidenceRangesChecked,0);
  const checked = await verifyReceipt(a,input.documents);
  assert.equal(checked.evidenceRangesChecked,1);
  assert.equal(checked.sourceTextsChecked,2);
  assert.equal(checked.sourcesComplete,true);
  assert.equal(checked.authenticityChecked,false);
  assert.equal(checked.semanticsReevaluated,false);
  assert.equal((await replayAudit(roundtrip(report))).status,'MATCH');
});

test('detects changed bytes, source mismatch, altered range, missing ID and unsupported decision', async () => {
  const report = await verifyAnswer(input);
  const a = await makeReceipt(report,'c1');
  await assert.rejects(makeReceipt(report,'c3'),/Unknown claim/);
  await assert.rejects(verifyReceipt({...a, createdAt: 'changed'}),/digest/);
  await assert.rejects(verifyReceipt(a,[{id:'a',text:'not it'}]),/text changed/);
  const shifted = roundtrip(a);
  shifted.claim.evidence[0].start--;
  shifted.claim.evidence[0].end--;
  await assert.rejects(verifyReceipt(await redigest(shifted),input.documents),/Quote mismatch/);
  a.claim.status = 'CONTRADICTED';
  await assert.rejects(verifyReceipt(await redigest(a)),/inconsistent/);
  report.claims[0].evidence[0].quote = 'b'.repeat(assertion.length);
  await assert.rejects(makeReceipt(report,'c1'),/Quote mismatch/);
  await assert.rejects(replayAudit(report),/differ/);
});

test('offline replay reuses actual recorded model rows, including previews, without calling a model', async () => {
  let calls = 0;
  const provider = { id: 'stub', version: 'v1', evaluate({stage,fragment}) {
    calls++;
    return { relation: stage === 'preview' ? 'QUALIFIES' : fragment.id === 'a:9' ? 'SUPPORTS' : 'UNRELATED',
      scores: { signal: .67 }, tokens: 22 };
  }};
  const report = await verifyAnswer({ provider, mode: 'balanced', claims: [{text:assertion,kind:'summary'}],
    documents:[{id:'a',name:'A',text:Array.from({length:28},(_,i)=>'Example '+i).join('\n')}] });
  assert.equal(calls,31);
  const replay = await replayAudit(roundtrip(report));
  assert.equal(replay.method,'reuse_recorded_observations');
  assert.equal(replay.networkCalls,0);
  assert.equal(calls,31);
  report.trace[8].relation = 'CONTRADICTS';
  await assert.rejects(replayAudit(report),/identity/);
  assert.equal(calls,31);
});

test('budget failures stay visible on receipts and cannot be replayed as complete runs', async () => {
  const report = await verifyAnswer({...input,maxCalls:0});
  const receipt = await makeReceipt(report,'c1');
  assert.equal(receipt.claim.status,'EVALUATION_INCOMPLETE');
  assert.equal((await verifyReceipt(receipt)).evidenceRangesExpected,0);
  await assert.rejects(replayAudit(report),/observations only/);
});

test('changing provider instances invalidates a reused cache even with identical labels', async () => {
  const cache=createEvaluationCache();
  const provider = { id:'same', version:'same', cacheScope:'text', evaluate:()=>({relation:'SUPPORTS'}) };
  const once = await verifyAnswer({...input,cache,provider});
  const same = await verifyAnswer({...input,cache,provider});
  const other = await verifyAnswer({...input,cache,provider:{...provider,evaluate:()=>({relation:'UNRELATED'})}});
  assert.equal(once.auditId,same.auditId);
  assert.equal(other.metrics.cacheHits,0);
  assert.notEqual(other.auditId,same.auditId);
});

test('very dense provider output fails early without partial success', async () => {
  const matches = Array.from({length:100},()=>({start:0,end:1,relation:'SUPPORTS'}));
  const provider = { id:'dense', version:'1', evaluate:()=>({relation:'SUPPORTS',matches}) };
  await assert.rejects(verifyAnswer({answer:'A.',provider,
    documents:[{id:'a',name:'A',text:'A.\n'.repeat(330)}]}), /output limit/);
});
