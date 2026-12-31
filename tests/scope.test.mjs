import test from 'node:test';
import assert from 'node:assert/strict';
import {currentRule,previousRule,reviewPolicyChange} from '../public_src/next/impact.js';
import {referencesIn} from '../public_src/next/scope.js';

const claim='Staff may open the cabinet.';
const doc=(text,id='policy',fields={})=>({id,name:'Test source',text,...fields});
const input=(a,b,claims=[claim])=>({
  before:{documents:Array.isArray(a)?a:[doc(a)]},
  after:{documents:Array.isArray(b)?b:[doc(b)]},
  claims,beforeDate:'2026-03-01',afterDate:'2026-09-01'
});
const review=async (...args)=>(await reviewPolicyChange(input(...args),{rule:currentRule})).items[0];

test('new scope warnings cannot turn proximity into semantic judgment or skip pairs',async()=>{
  for(const joiner of [' ','\n','\r\n\r\n']){
    const source=input(claim,claim+joiner+'Supervision is required.');
    const [v3,v4]=await Promise.all([previousRule,currentRule].map(rule=>reviewPolicyChange(source,{rule})));
    const [item]=v4.items;
    assert.equal(v3.items[0].category,'UNCHANGED');
    assert.equal(item.category,'CONTEXT');
    assert.notEqual(v3.reviewId,v4.reviewId);
    for(const side of ['before','after']){
      assert.deepEqual(v3[side].audits,v4[side].audits);
      assert.deepEqual(v3[side].coverage,v4[side].coverage);
      assert.deepEqual(v3.items[0][side].evidence,item[side].evidence);
      assert.equal(item[side].status,'SUPPORTED');
    }
    const [q]=item.after.context;
    assert.equal(q.relation,null);
    assert.equal(q.method,'condition_cue');
    assert.equal(source.after.documents[0].text.slice(q.start,q.end),q.quote);
    assert.equal(v4.automaticApproval,false);
  }
  await assert.rejects(reviewPolicyChange(input(claim,claim),{rule:'guess'}),/rule/);
});

test('removed operating conditions retain old coordinates and new headers constrain adjacency',async()=>{
  const text=claim+'\nThe custodian cannot supply keys.';
  const item=await review(text,claim);
  assert.equal(item.category,'CONTEXT');
  assert.equal(item.before.context[0].method,'operation_cue');
  assert.equal(item.before.context[0].line,2);
  assert.equal(item.after.context.length,0);
  assert.equal((await review(claim,claim+'\n# Canteen\nA card is required.')).category,'UNCHANGED');
  const pages=doc(text,'policy',{spans:[
    {start:0,end:claim.length,page:1},{start:claim.length+1,end:text.length,page:2}
  ]});
  assert.equal((await review(claim,[pages])).category,'UNCHANGED');
});

test('an explicit heading can link an active amendment, never a partial ID or inactive clause',async()=>{
  const source=doc('# Per Q-727\n'+claim);
  assert.deepEqual([...referencesIn('Q-727a, Q-727 • 727 • policy • aQ-727')],['Q-727a','Q-727','aQ-727']);
  const terms='Prior authorization is required.';
  const missed=[doc(terms,'Q-72'),doc(terms,'Q-727b'),doc(terms,'Q-727',{validTo:'2026-08-31'})];
  assert.equal((await review([source],[source,...missed])).category,'UNCHANGED');
  const row=await review([source],[doc(terms,'Q-727'),source]);
  assert.equal(row.after.context[0].documentId,'Q-727');
  assert.equal(row.after.context[0].method,'reference_cue');
  assert.equal(row.after.context[0].relation,null);
});

test('a possible replacement is never counted as support and ambiguous suggestions are refused',async()=>{
  const changed='Visitors may open the cabinet.';
  const row=await review(claim,changed);
  assert.equal(row.category,'LOST');
  assert.equal(row.after.evidenceCount,0);
  assert.equal(row.after.context[0]?.method,'revision_cue');
  const duplicate=await review(claim,changed+'\n'+changed);
  assert.equal(duplicate.after.contextCount,0);
  assert.equal(duplicate.category,'LOST');
});

test('literal modal statements are not their own warnings and sibling claims stay independent',async()=>{
  const statement='The operator must wear a badge.';
  const updated=statement+'\nRepeat after each shift.';
  assert.equal((await review(statement,statement,[statement])).category,'UNCHANGED');
  const single=await review(statement,updated,[statement]);
  const batch=await review(statement,updated,[statement,'Repeat after each shift.']);
  assert.deepEqual(single,batch);
  assert.equal(single.after.context[0].method,'repeat_cue');
});

test('a distant exclusion note is retrievable without assigning polarity or crossing an unrelated chapter',async()=>{
  for(const note of ['* Excluding night work.','Nota: Excluyendo los festivos.']){
    const text=claim+'\nChange notice 18.\n'+note;
    const row=await review(claim,text);
    assert.equal(row.category,'CONTEXT');
    assert.equal(row.after.context[0].line,3);
    assert.equal(row.after.context[0].relation,null);
    assert.equal(row.after.context[0].quote,note);
    assert.equal((await review(claim,claim+'\n# Other\n'+note)).category,'UNCHANGED');
  }
});
