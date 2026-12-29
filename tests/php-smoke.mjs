import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import worker from '../worker/index.js';

const php=process.env.PHP_BIN || 'php';
const disable='curl_init,curl_setopt_array,curl_exec,curl_getinfo,curl_error,curl_close';
const source=path=>new URL('../'+path,import.meta.url);
const fixtureBlock=(n,positive=false)=>({id:'s'+n,title:'Ejemplo '+n,page:null,location:'sin página',
  text:positive?'Prueba sintética fixture-evidence.':'Otro fragmento.'});
async function host(t,simulate=false) {
  const root=await mkdtemp(join(tmpdir(),'tracedocs-php-'));
  const dir=join(root,'public_html','TraceDocs');
  await mkdir(dir,{recursive:true});
  await Promise.all([copyFile(source('siteground/backend.php'),join(dir,'backend.php')),
    copyFile(source('public_src/demo.json'),join(dir,'demo.json')),
    copyFile(source('tests/fixtures/php-router.php'),join(root,'router.php'))]);
  // Use only the copied fixture, a dedicated throwaway quota folder and no
  // inherited credentials. PHP 8 allows a test double for a disabled function.
  const child=spawn(php,['-d','display_errors=0','-d','log_errors=1','-d','disable_functions='+disable,
    '-S','127.0.0.1:0','-t','public_html','router.php'],{
    cwd:root,env:{PATH:process.env.PATH,TYPESAFE_API_KEY:simulate?'offline-fixture':'',
      TRACEDOCS_PHP_FIXTURE:'loopback'},stdio:['ignore','ignore','pipe']});
  let logs='';
  t.after(async()=>{
    if (child.exitCode===null && !child.signalCode) {
      const closed=once(child,'close'); child.kill(); await closed;
    }
    await rm(root,{recursive:true,force:true});
    assert.doesNotMatch(logs,/PHP (Warning|Fatal error|Notice|Deprecated)|fixture-evidence|offline-fixture|malformed fixture/);
  });
  const url=await new Promise((ok,fail)=>{
    child.once('error',fail);
    child.once('exit',()=>fail(Error('PHP stopped')));
    child.stderr.on('data',chunk=>{
      logs+=chunk.toString();
      const m=logs.match(/http:\/\/127\.0\.0\.1:(\d+)/);
      if (m) ok(m[0]+'/TraceDocs');
    });
  });
  const call=(path,data)=>fetch(url+path,data?{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify(data)}:{});
  const rpc=async(method,params={})=>(await call('/mcp',{jsonrpc:'2.0',id:1,method,params})).json();
  return {call,rpc,store:()=>readFile(join(root,'tracedocs-private','ip-usage.json'),'utf8')};
}

test('PHP CLI, cURL and mbstring are available for the isolated adapter tests',()=>{
  const result=execFileSync(php,['-r','echo PHP_VERSION." ".(int)extension_loaded("mbstring").(int)extension_loaded("curl");'],{encoding:'utf8'});
  console.log('PHP runtime',result.split(' ')[0]);
  assert.match(result,/^8\.\d+\.\d+.* 11$/);
  execFileSync(php,['-l',source('siteground/backend.php').pathname]);
});

test('PHP and Worker agree on classic discovery and offline requests', {timeout:20000},async t=>{
  const {call,rpc}=await host(t);
  const local=async(method,params={})=>(await worker.fetch(new Request('https://example.test/mcp',{
    method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),{})).json();
  const status=await (await call('/api/status')).json();
  assert.equal(status.jev_available,false);
  assert.equal(status.usage_remaining,10);
  assert.deepEqual((await rpc('initialize')).result,(await local('initialize')).result);
  for(const name of ['tools/list','tools/call']) {
    const params=name==='tools/list'?{}:{name:'inspect_document',arguments:{}};
    const payload=(await rpc(name,params)).result,reference=(await local(name,params)).result;
    if(name==='tools/list') {
      assert.deepEqual(payload.tools.map(t=>t.name).sort(), reference.tools.map(t=>t.name).sort());
    } else {
      assert.equal(payload.structuredContent.block_count,12);
      assert.deepEqual(payload.structuredContent.blocks.map(b=>b.id),reference.structuredContent.blocks.map(b=>b.id));
    }
  }
  assert.equal((await call('/api/evaluate',{question:'Where?',blocks:[fixtureBlock(1)]})).status,503);
  assert.equal((await call('/api/evaluate',{question:'Where?',blocks:[fixtureBlock(1),fixtureBlock(1)]})).status,400);
  assert.equal((await call('/api/next/verify_answer',{})).status,404);
  for (const [name,args] of [['inspect_document',{query:'extra'}],['inspect_document',[]],
    ['verify_claim',{evidence:fixtureBlock(1),claim:'Example',ignored:true}]]) {
    const params={name,arguments:args};
    assert.equal((await local('tools/call',params)).error.code,-32602);
    assert.equal((await rpc('tools/call',params)).error?.code,-32602,'Unexpected fields or array allowed in '+name);
  }
});

test('PHP fixture exercises Jev preview, failure recovery, null page and daily quota without network',{timeout:20000},async t=>{
  const {call,store}=await host(t,true);
  const audit=(blocks,question='Where is the statement?')=>call('/api/evaluate',{blocks,question});
  const first=await (await audit([fixtureBlock(1,true)])).json();
  assert.equal(first.status,'supported');
  assert.equal(first.evidence[0].page,null);
  assert.equal(first.evidence[0].signals.evidence,.9);
  const blocks=Array.from({length:25},(_,i)=>fixtureBlock(i,i===24));
  const result=await (await audit(blocks)).json();
  assert.equal(result.evidence[0].block_id,'s24');
  assert.equal(result.metrics.blocks_evaluated,1);
  assert.equal(result.metrics.preview_only_blocks,24);
  assert.equal(result.metrics.jev_calls,4);
  assert.equal((await audit(blocks,'malformed fixture')).status,502);
  assert.equal((await (await call('/api/status')).json()).usage_used,2);
  for(let i=2;i<10;i++) assert.equal((await audit([fixtureBlock(i)])).status,200);
  assert.equal((await audit([fixtureBlock(11)])).status,429);
  const raw=await store();
  assert.doesNotMatch(raw,/127\.0\.0\.1|fixture|question|text/);
  assert.equal(Object.values(JSON.parse(raw))[0].usage_count,10);
});
