import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,stat,chmod,link,symlink,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {storeAt} from '../server/register/store.mjs';
import {registerExample} from '../public_src/next/registry-demo.js';
import {registerFile} from '../server/register/contracts.mjs';

const cli=promisify(execFile);
async function location(t){
  const dir=await mkdtemp(join(tmpdir(),'tracedocs-store-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'private.tracedocs.json');
  const store=storeAt(file);
  const {journal}=await registerExample();
  return {dir,file,store,journal};
}

test('round trip, owner-only permissions, overwrite guard and atomic revision',async t=>{
  const {dir,file,store,journal}=await location(t);
  await store.create(journal);
  assert.deepEqual(registerFile.parse(JSON.parse(await readFile(file))),journal);
  await assert.rejects(store.create(journal),/FILE_EXISTS/);
  const raw=await readFile(file);
  const event={op:'revise',asOf:'2026-09-10'};
  await assert.rejects(store.append(event,{expectedHead:'0'.repeat(64)}),/HEAD_CHANGED/);
  await assert.rejects(store.append(event,{expectedHead:journal.head,signal:AbortSignal.abort()}),{name:'AbortError'});
  assert.deepEqual(await readFile(file),raw);
  const next=await store.append(event,{expectedHead:journal.head});
  assert.notEqual(next.journal.head,journal.head);
  if(process.platform!=='win32')assert.equal((await stat(file)).mode&0o777,0o600);
  assert.deepEqual((await storeAt(file).read()).journal,next.journal);
  assert.deepEqual(await readdir(dir),['private.tracedocs.json']);
  await assert.rejects(store.read({expectedHead:journal.head}),/HEAD_CHANGED/);
});

test('one writer wins, losers must reload, stale locks fail closed',async t=>{
  const {file,store,journal}=await location(t);
  await store.create(journal);
  const write=i=>storeAt(file).append({op:'revise',asOf:'2026-10-0'+i},{expectedHead:journal.head});
  const result=await Promise.allSettled([write(1),write(2),write(3)]);
  const wins=result.filter(x=>x.status==='fulfilled');
  assert.equal(wins.length,1);
  assert(result.every(x=>x.status==='fulfilled'||/FILE_BUSY|HEAD_CHANGED/.test(x.reason.message)));
  assert.equal((await store.read()).journal.head,wins[0].value.journal.head);
  await writeFile(file+'.lock','stale');
  await assert.rejects(write(4),/FILE_BUSY/);
  assert.equal(await readFile(file+'.lock','utf8'),'stale');
});

test('links, directories, broad permissions and corrupt data cannot serve as a private register',
  {skip:process.platform==='win32'},async t=>{
  const {file,dir,store,journal}=await location(t);
  await store.create(journal);
  const alias=join(dir,'alias');
  await symlink(file,alias);
  await assert.rejects(storeAt(alias).read(),/UNSAFE_FILE/);
  await assert.rejects(storeAt(dir).read(),/UNSAFE_FILE/);
  await chmod(file,0o644);
  await assert.rejects(store.read(),/PRIVATE_FILE_REQUIRED/);
  await chmod(file,0o600);
  await link(file,join(dir,'hardlink'));
  await assert.rejects(store.read(),/UNSAFE_FILE/);
  await rm(join(dir,'hardlink'));
  const forged=structuredClone(journal);
  forged.events[0].payload.name='sensitive-canary';
  await writeFile(file,JSON.stringify(forged));
  await assert.rejects(store.read(),/mismatch/);
  await assert.rejects(cli(process.execPath,['scripts/register.mjs','status','--file',file]),err=>{
    assert.equal(err.code,2);assert.equal(err.stdout,'');assert.doesNotMatch(err.stderr,/sensitive-canary|private.tracedocs/);
    return true;
  });
});

test('the CLI reopens historical and active states in independent Node processes',async t=>{
  const {file}=await location(t);
  const run=async(...args)=>JSON.parse((await cli(process.execPath,['scripts/register.mjs',...args,'--file',file])).stdout);
  const first=await run('demo','--lang','es');
  const old=await run('status','--at','2','--head',first.head);
  assert.equal(first.counts.stale,4);
  assert.equal(old.counts.stale,0);
  assert.equal(old.latestHead,first.head);
  assert.equal((await run('validity','--as-of','2026-09-01','--id','BOT-02')).validity,'STALE');
  const quote=await run('passage','--id','SPEC-17','--side','after','--kind','evidence');
  assert.match(quote.source.quote,/20 piezas/);
  assert.equal((await run('history')).history.length,3);
});
