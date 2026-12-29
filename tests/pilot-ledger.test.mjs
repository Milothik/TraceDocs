import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash,randomUUID } from 'node:crypto';
import { mkdtemp,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Worker } from 'node:worker_threads';
import { spawnSync } from 'node:child_process';
import { openLedger,fixtureUnits } from '../experiments/pilot/ledger.mjs';

const key=(x=randomUUID())=>createHash('sha256').update(String(x)).digest('hex');
const actor={tenant:key('team'),owner:key('account'),agent:key('client')};
const rules={globalUnits:300,providerUnits:200,identityUnits:36,agentUnits:100,maxCalls:3,maxUnitsPerCall:6};
const ask=(calls=3)=>({request:key(),intent:key(),consent:key(),calls,provider:'fixture-jev'});
async function create(t,settings=rules){
  const dir=await mkdtemp(join(tmpdir(),'td-ledger-'));
  const file=join(dir,'fixture.sqlite');
  const dbs=new Set();
  t.after(async()=>{for(const db of dbs)db.close();await rm(dir,{recursive:true,force:true});});
  function open(){const db=openLedger(file,settings);dbs.add(db);return db;}
  const db=open();
  return {file,db,open,stop(d){dbs.delete(d);d.close();}};
}

test('spending starts disabled, all caps and tariff rounding are explicit and fail closed',async t=>{
  assert.deepEqual([0,1,99,100,101,500].map(fixtureUnits),[1,2,2,2,3,6]);
  for(const n of [1.01,NaN,-1,'1',Number.MAX_SAFE_INTEGER])assert.throws(()=>fixtureUnits(n));
  const {db,file}=await create(t);
  const admin=db.operator;
  assert.throws(()=>db.reserve(actor,ask()),/PILOT_STOPPED/);
  admin.setEnabled(true);
  assert.throws(()=>db.reserve(actor,ask(4)),/RUN_CAP/);
  assert.throws(()=>db.reserve(actor,{...ask(),text:'private'}),/INVALID_LEDGER_INPUT/);
  assert.throws(()=>db.reserve({...actor,owner:'user@example.invalid'},ask()),/INVALID_LEDGER_INPUT/);
  assert.throws(()=>openLedger(file,{...rules,globalUnits:400}),/CAMPAIGN_RULES_MISMATCH/);
  const request=ask();
  const {ticket}=db.reserve(actor,request);
  assert.throws(()=>db.reserve(actor,request),/DUPLICATE_REQUEST/);
  assert.throws(()=>db.reserve(actor,{...request,request:key()}),/DUPLICATE_REQUEST/);
  assert.throws(()=>db.reserve({...actor,tenant:key()},ask()),/TRIAL_UNAVAILABLE/);
  for(const field of Object.keys(actor)){
    const outsider={...actor,[field]:key()};
    assert.throws(()=>db.status(outsider,ticket),/UNAVAILABLE/);
    assert.throws(()=>db.dispatch(outsider,ticket,1),/UNAVAILABLE/);
  }
  assert.throws(()=>admin.finish(actor,ticket,true),/NO_ATTEMPT/);
  assert.equal(admin.overview().held,18);
  const job=db.dispatch(actor,ticket,1);
  assert.throws(()=>db.dispatch(actor,ticket,1),/ALREADY_DISPATCHED/);
  assert.throws(()=>db.dispatch(actor,ticket,4),/ATTEMPT_DENIED/);
  admin.setEnabled(false);
  assert.throws(()=>db.dispatch(actor,ticket,2),/PILOT_STOPPED/);
  const event=randomUUID();
  assert.throws(()=>admin.acknowledge(actor,ticket,job,event,501),/USAGE_REQUIRES_REVIEW/);
  assert.deepEqual(admin.acknowledge(actor,ticket,job,event,107),{units:3,duplicate:false});
  assert.deepEqual(admin.acknowledge(actor,ticket,job,event,107),{units:3,duplicate:true});
  assert.throws(()=>admin.acknowledge(actor,ticket,job,event,108),/EVENT_CONFLICT/);
  const completed=admin.finish(actor,ticket,true);
  assert.equal(completed.spent,3);
  assert.equal(completed.state,'SUCCEEDED');
  assert.deepEqual(admin.finish(actor,ticket,true),completed);
  assert.throws(()=>admin.finish(actor,ticket,false),/OUTCOME_CONFLICT/);
  assert.deepEqual(admin.overview(),{enabled:false,held:0,spent:3,limit:300});
  admin.setEnabled(true);
  assert.throws(()=>db.reserve(actor,ask()),/TRIAL_UNAVAILABLE/);
  assert.throws(()=>admin.allowRetry(actor,ticket),/RETRY_DENIED/);
  assert.equal(admin.history().filter(x=>x.action==='RELEASE')[0].units,15);
  assert.doesNotMatch(JSON.stringify(admin.history()),/private|user@example|documents|consent|intent|agent|owner/);
});

test('restart preserves ambiguous consumption and an operator can allow one controlled retry',async t=>{
  const {db,open,stop}=await create(t);
  db.operator.setEnabled(true);
  const {ticket}=db.reserve(actor,ask());
  const attempt=db.dispatch(actor,ticket,1);
  stop(db);
  const next=open(),admin=next.operator;
  assert.equal(admin.pending().length,1);
  assert.deepEqual(admin.inspect(ticket).actor,actor);
  assert.equal(admin.inspect(ticket).attempts[0].id,attempt);
  assert.equal(admin.finish(actor,ticket,false).state,'UNCERTAIN');
  assert.equal(admin.overview().held,18);
  assert.throws(()=>next.reserve(actor,ask()),/TRIAL_UNAVAILABLE/);
  assert.throws(()=>next.dispatch(actor,ticket,2),/ATTEMPT_DENIED/);
  assert.throws(()=>admin.allowRetry(actor,ticket),/RETRY_DENIED/);
  const event=randomUUID();
  admin.acknowledge(actor,ticket,attempt,event,200);
  assert.equal(admin.finish(actor,ticket,false).spent,3);
  assert.throws(()=>next.reserve(actor,ask()),/TRIAL_UNAVAILABLE/);
  admin.allowRetry(actor,ticket);
  const retry=next.reserve(actor,ask(1)).ticket;
  const job=next.dispatch(actor,retry,1);
  assert.throws(()=>admin.acknowledge(actor,retry,job,event,200),/EVENT_CONFLICT/);
  admin.acknowledge(actor,retry,job,randomUUID(),100);
  admin.finish(actor,retry,false);
  assert.equal(admin.overview().spent,5);
  assert.throws(()=>admin.allowRetry(actor,retry),/RETRY_DENIED/);
  assert.equal(admin.pending().length,0);
});

test('agent, owner, provider and global ceilings include unsettled reservations',async t=>{
  for(const [field,code] of [['agentUnits','AGENT'],['identityUnits','IDENTITY'],
    ['providerUnits','PROVIDER'],['globalUnits','GLOBAL']]){
    const {db}=await create(t,{...rules,[field]:18});
    db.operator.setEnabled(true);
    const {ticket}=db.reserve(actor,ask());
    let other={...actor,owner:key()};
    if(field==='identityUnits'){
      const id=db.dispatch(actor,ticket,1);
      db.operator.acknowledge(actor,ticket,id,randomUUID(),1);
      db.operator.finish(actor,ticket,false);
      db.operator.allowRetry(actor,ticket);
      other=actor;
    }
    assert.throws(()=>db.reserve(other,ask()),new RegExp(code+'_CAP'));
  }
});

test('a process exiting immediately after dispatch leaves a recoverable, fully funded hold',async t=>{
  const {db,file}=await create(t);
  db.operator.setEnabled(true);
  const code=[
    "import {openLedger} from './experiments/pilot/ledger.mjs';",
    "import {readFileSync} from 'node:fs';",
    "const {file,rules,actor,request}=JSON.parse(readFileSync(0,'utf8'));",
    "const ledger=openLedger(file,rules);",
    "const {ticket}=ledger.reserve(actor,request);",
    "ledger.dispatch(actor,ticket,1);",
    "process.exit(23);"
  ].join('\n');
  const result=spawnSync(process.execPath,['--input-type=module','-e',code],
    {input:JSON.stringify({file,rules,actor,request:ask()}),timeout:20000});
  assert.equal(result.status,23);
  const [unresolved]=db.operator.pending();
  assert.equal(db.operator.overview().held,18);
  assert.equal(db.status(actor,unresolved.id).unconfirmed,1);
  assert.throws(()=>db.reserve(actor,ask()),/TRIAL_UNAVAILABLE/);
  assert.equal(db.operator.finish(actor,unresolved.id,false).state,'UNCERTAIN');
});

async function race(t,file,settings,actors){
  const gate=new SharedArrayBuffer(4),workers=[];
  const jobs=actors.map(actor=>{
    const worker=new Worker(new URL('./fixtures/pilot-race.mjs',import.meta.url),
      {workerData:{file,rules:settings,actor,request:ask(1),gate}});
    workers.push(worker);
    const wait=()=>new Promise((resolve,reject)=>{
      worker.once('message',resolve);worker.once('error',reject);
    });
    const ready=wait(),result=ready.then(()=>wait());
    return {ready,result};
  });
  t.after(()=>Promise.all(workers.map(w=>w.terminate())));
  try{
    await Promise.all(jobs.map(x=>x.ready));
    const signal=new Int32Array(gate);
    Atomics.store(signal,0,1);
    Atomics.notify(signal,0);
    return await Promise.all(jobs.map(x=>x.result));
  }finally{await Promise.all(workers.map(w=>w.terminate()));}
}
test('six concurrent connections allow one identity exactly one reservation', {timeout:30000},async t=>{
  const {file,db}=await create(t);
  db.operator.setEnabled(true);
  const run=await race(t,file,rules,Array(6).fill(actor));
  assert.equal(run.filter(x=>x.ticket).length,1);
  assert.equal(run.filter(x=>x.error==='TRIAL_UNAVAILABLE').length,5);
  assert.equal(db.operator.overview().held,6);
});
test('six concurrent identities cannot overdraw a shared two-attempt trial pool', {timeout:30000},async t=>{
  const config={...rules,globalUnits:12};
  const {file,db}=await create(t,config);
  db.operator.setEnabled(true);
  const run=await race(t,file,config,Array.from({length:6},()=>({...actor,owner:key()})));
  assert.equal(run.filter(x=>x.ticket).length,2);
  assert.equal(run.filter(x=>x.error==='GLOBAL_CAP').length,4);
  assert.equal(db.operator.overview().held,12);
});
