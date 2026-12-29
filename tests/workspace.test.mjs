import test from 'node:test';
import assert from 'node:assert/strict';
import { example } from '../public_src/web/example.js';
import { draftFrom,inputFrom,markEdits,makeSession,parseSession,freshNotes } from '../public_src/web/session.js';
import { compareDocuments } from '../public_src/next/compare.js';
import { reviewPolicyChange } from '../public_src/next/impact.js';

test('workspace serialization keeps file line endings, reviewed claims and human notes separate',async()=>{
  const input=example();
  input.before.text=input.before.text.replaceAll('\n','\r\n');
  assert.deepEqual(inputFrom(draftFrom(input)),input);
  const review=await reviewPolicyChange(input);
  const notes=input.claims.map(freshNotes);
  notes[2]={decision:'revise',note:'Changed 👁'};
  const session=await makeSession(input,review.reviewId,notes);
  assert.deepEqual(await parseSession(JSON.stringify(session)),{input,reviewId:review.reviewId,notes});
  notes[2].note='Changed';
  await assert.rejects(parseSession(JSON.stringify({...session,notes})),/Checksum/);
  await assert.rejects(parseSession(JSON.stringify({...session,extra:{}})));
  const bad=structuredClone(session);
  bad.input.before.text+='.';
  await assert.rejects(parseSession(JSON.stringify(bad)),/Checksum/);
});
test('unlinked edit view preserves missed restrictions for manual review',async()=>{
  const claim='Visitors may use the dock.';
  const edit='The keys cannot be collected at present.';
  const input={before:{text:claim},after:{text:claim+'\n'+edit},claims:[claim]};
  const report=await reviewPolicyChange(input);
  const rows=markEdits(compareDocuments(input.before,input.after),report);
  assert.equal(rows.length,1);
  assert.equal(rows[0].text,edit);
  assert.equal(rows[0].linked,false);
  assert.equal(report.automaticApproval,false);
});
test('restoring valid JSON cannot inject behavior into an annotation',async()=>{
  const request=example();
  const report=await reviewPolicyChange(request);
  const notes=request.claims.map(freshNotes);
  const attempt=async()=>parseSession(JSON.stringify(await makeSession(request,report.reviewId,notes)));
  notes[0].accept=true;
  await assert.rejects(attempt());
  delete notes[0].accept;
  notes[0].decision='silently_send';
  await assert.rejects(attempt());
  notes[0].decision='retain';
  notes[0].note='a'.repeat(2001);
  await assert.rejects(attempt());
});
