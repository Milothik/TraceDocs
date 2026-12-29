import { test } from 'node:test';
import { spawn, execFile } from 'node:child_process';
import assert from 'node:assert/strict';
import { promisify } from 'node:util';
import { verifyAnswer, makeReceipt, verifyReceipt } from '../public_src/next/index.js';
import { example } from '../public_src/studio/example.js';

const run=promisify(execFile);
const env={...process.env,TYPESAFE_API_KEY:'',TRACEDOCS_NEXT_JEV_API_KEY:'',TRACEDOCS_NEXT_JEV_MAX_CALLS:'0',
  TRACEDOCS_STATIC_ONLY:'0',TRACEDOCS_HOST:'127.0.0.1',TRACEDOCS_BASE_PATH:'TraceDocs',
  TRACEDOCS_TOKEN:'fixture-only-not-secret-do-not-use',PORT:'0'};

test('the five documented findings survive localization with source-specific coordinates',async()=>{
  for (const [language,start,end] of [['en',138,179],['es',174,238]]) {
    const input=example(language);
    const report=await verifyAnswer(input);
    assert.equal(report.coverage.evaluated,100);
    assert.equal(report.coverage.complete,true);
    assert.deepEqual(report.claims.map(c=>c.status),[
      'CONTRADICTED','SUPPORTED','PARTIALLY_SUPPORTED','INSUFFICIENT_EVIDENCE','SUPPORTED'
    ]);
    const [first,second,,,last]=report.claims;
    const link=first.evidence[0];
    assert.deepEqual([link.fragmentId,link.line,link.start,link.end],['policy:4',7,start,end]);
    assert.equal(input.documents[0].text.slice(start,end),link.quote);
    assert.deepEqual(second.evidence.map(e=>e.fragmentId),['policy:7','guide:7']);
    assert.deepEqual(second.sensitivity.map(group=>group.without),['INSUFFICIENT_EVIDENCE']);
    assert.equal(last.evidence[0].fragmentId,'policy:8');
    assert.equal(last.citationChecks[0].reference,'guide:4');
    assert.equal(last.citationChecks[0].status,'UNSUPPORTED');
    const receipt=await makeReceipt(report,first.id);
    assert.equal((await verifyReceipt(receipt,input.documents)).sourcesComplete,true);
    const translation=example(language==='en'?'es':'en');
    await assert.rejects(verifyReceipt(receipt,translation.documents),/Source text changed/);
  }
});

test('documented stdio example reads bounded evidence and forgets the report',{timeout:30000},async()=>{
  const {stdout}=await run(process.execPath,['examples/agent.mjs'],{env});
  assert.equal(JSON.parse(stdout).also.citation,'UNSUPPORTED');
  assert.doesNotMatch(stdout,/handle|fixture-only/);
});
test('documented HTTP example consumes a real authenticated NDJSON response',{timeout:30000},async t=>{
  const server=spawn(process.execPath,['app.mjs'],{env,stdio:['ignore','pipe','inherit']});
  t.after(()=>server.kill());
  const port=await new Promise((ok,fail)=>{
    server.once('exit',()=>fail(Error('server stopped')));
    server.stdout.on('data',bytes=>{const m=String(bytes).match(/listening on (\d+)/);if(m)ok(m[1]);});
  });
  const {stdout}=await run(process.execPath,['examples/http.mjs'],{env:{...env,PORT:port}});
  assert.equal(JSON.parse(stdout).checked.sourceTextsChecked,2);
  assert.doesNotMatch(stdout,/handle|fixture-only/);
});
