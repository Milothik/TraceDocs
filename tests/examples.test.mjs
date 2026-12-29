import { test } from 'node:test';
import { spawn, execFile } from 'node:child_process';
import assert from 'node:assert/strict';
import { promisify } from 'node:util';

const run=promisify(execFile);
const env={...process.env,TYPESAFE_API_KEY:'',TRACEDOCS_NEXT_JEV_API_KEY:'',TRACEDOCS_NEXT_JEV_MAX_CALLS:'0',
  TRACEDOCS_STATIC_ONLY:'0',TRACEDOCS_HOST:'127.0.0.1',TRACEDOCS_BASE_PATH:'TraceDocs',
  TRACEDOCS_TOKEN:'fixture-only-not-secret-do-not-use',PORT:'0'};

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
