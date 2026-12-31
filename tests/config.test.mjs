import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { nextConfig } from '../server/config.mjs';

test('classic and Next evaluator credentials are isolated and ceilings fail closed',()=>{
  const base={TYPESAFE_API_KEY:'classic',TRACEDOCS_NEXT_JEV_MAX_CALLS:'7'};
  assert.deepEqual(nextConfig(base),{apiKey:undefined,jevCeiling:0});
  assert.equal(nextConfig({...base,TRACEDOCS_NEXT_JEV_API_KEY:' '}).jevCeiling,0);
  const own={...base,TRACEDOCS_NEXT_JEV_API_KEY:'next'};
  assert.deepEqual(nextConfig(own),{apiKey:'next',jevCeiling:7});
  for (const budget of ['0','+5','5001','5e1','0xff',' 100','999999999','-1','1.1','']) {
    assert.equal(nextConfig({...own,TRACEDOCS_NEXT_JEV_MAX_CALLS:budget}).jevCeiling,0);
  }
});

async function start(t,extra={}) {
  const p=spawn(process.execPath,['app.mjs'],{env:{...process.env,PORT:'0',TRACEDOCS_HOST:'127.0.0.1',
    TYPESAFE_API_KEY:'',TRACEDOCS_TOKEN:'',TRACEDOCS_BASE_PATH:'TraceDocs',
    TRACEDOCS_NEXT_JEV_API_KEY:'next',TRACEDOCS_STATIC_ONLY:'0',TRACEDOCS_NEXT_JEV_MAX_CALLS:'0',...extra},
    stdio:['ignore','pipe','inherit']});
  t.after(()=>p.kill());
  const port=await new Promise((ok,fail)=>{
    p.once('exit',()=>fail(Error('server stopped')));
    p.stdout.on('data',bytes=>{const m=String(bytes).match(/listening on (\d+)/);if(m)ok(m[1]);});
  });
  return 'http://127.0.0.1:'+port+'/TraceDocs';
}

test('static preview cannot expose any classic or Next tools', {timeout:30000}, async t=>{
  const root=await start(t,{TRACEDOCS_STATIC_ONLY:'1',TYPESAFE_API_KEY:'stub'});
  for(const path of ['/studio/','/next/index.js']) assert.equal((await fetch(root+path)).status,200);
  for(const path of ['/api/status','/api/evaluate','/api/next/verify_answer','/mcp','/mcp/next']) {
    assert.equal((await fetch(root+path)).status,404);
    assert.equal((await fetch(root+path,{method:'POST',body:'{}'})).status,404);
  }
});

test('enabling only the Next key never makes a classic key available', {timeout:30000}, async t=>{
  const root=await start(t);
  const status=await (await fetch(root+'/api/status')).json();
  assert.equal(status.jev_available,false);
});

test('a public listener requires a token even when accessed via loopback', {timeout:30000}, async t=>{
  const root=await start(t,{TRACEDOCS_HOST:'0.0.0.0',TRACEDOCS_NEXT_JEV_API_KEY:''});
  const response=await fetch(root+'/api/next/inspect_collection',{method:'POST',body:'{}'});
  assert.equal(response.status,403);
  assert.equal((await response.json()).error,'REMOTE_ACCESS_DISABLED');
});
