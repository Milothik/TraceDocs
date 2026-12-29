import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewIndustrialChange,buildIndustrialQueue } from '../experiments/industrial/guard.mjs';
const d=(id,text,extra={})=>({id,name:id,text,...extra});
const claim='Minor deviations may be closed by production.';
const sop=d('sop',claim);
const make=(before,after)=>({before:{documents:before},after:{documents:after},beforeDate:'2026-01-01',afterDate:'2026-02-01',claims:[{text:claim,citations:['sop:1']}]});
test('new related source triggers unresolved scope, not false contradiction or forced approval',async()=>{
const {report,queue}=await reviewIndustrialChange(make([sop],[sop,d('annex','Quality approval is required before any deviation can be closed.')]));
assert.equal(report.items[0].category,'UNCHANGED');assert.equal(queue.items[0].action,'review');assert.equal(queue.items[0].reason,'UNRESOLVED_COLLECTION_SCOPE');assert.equal(queue.items[0].relatedSourceChanges[0].documentId,'annex');assert.equal(queue.items[0].requiresHumanDecision,true);assert.equal(queue.automaticApproval,false);assert.equal(queue.queueId,(await buildIndustrialQueue(report)).queueId);});
test('future amendment does not trigger an active-source flag',async()=>{
const {queue}=await reviewIndustrialChange(make([sop],[sop,d('annex','Quality must close deviations.',{validFrom:'2026-03-01'})]));assert.equal(queue.items[0].action,'keep');assert.deepEqual(queue.changes,[]);});
test('out-of-scope document change remains a possible scope flag, not proof of semantic relevance',async()=>{
const {queue}=await reviewIndustrialChange(make([sop,d('unrelated','The cafeteria is closed.')],[sop,d('unrelated','The cafeteria is open.')]));assert.equal(queue.items[0].action,'review');assert.equal(queue.items[0].reason,'UNRESOLVED_COLLECTION_SCOPE');assert.equal(queue.changes[0].kind,'changed');});
test('no changed sources preserves native action; original engine is unmodified',async()=>{
const {report,queue}=await reviewIndustrialChange(make([sop],[sop]));assert.equal(report.items[0].category,'UNCHANGED');assert.equal(queue.items[0].action,'keep');assert.equal(queue.items[0].requiresHumanDecision,true);});
test('removing an unrelated document is flagged for human scope review',async()=>{
const {queue}=await reviewIndustrialChange(make([sop,d('other','Original related instruction.')],[sop]));assert.equal(queue.changes[0].kind,'no_longer_active');assert.equal(queue.items[0].action,'review');});
test('reject unsupported report schema',async()=>{await assert.rejects(buildIndustrialQueue({schema:'fake',automaticApproval:true}));});
