// An offline spending-control experiment. No currency, payment API, user text,
// provider tokens, API keys or personal profile fields belong in this file.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const digest=z.string().regex(/^[a-f0-9]{64}$/);
const uid=z.string().uuid();
const amount=z.int().min(1).max(100_000_000);
const config=z.strictObject({
  globalUnits:amount,providerUnits:amount,identityUnits:amount,agentUnits:amount,
  maxCalls:z.int().min(1).max(120),maxUnitsPerCall:z.int().min(1).max(10000)
});
const actorShape=z.strictObject({tenant:digest,owner:digest,agent:digest});
const requestShape=z.strictObject({request:digest,intent:digest,consent:digest,
  provider:z.enum(['fixture-jev','fixture-gateway']),calls:z.int().min(1).max(120)});
const fail=code=>{throw new Error(code);};
const validate=(shape,value)=>{const r=shape.safeParse(value);return r.success?r.data:fail('INVALID_LEDGER_INPUT');};

// Example tariff only. Round up once for one acknowledged attempt. Use
// integers throughout so boundary cases cannot overdraw an allowance.
export function fixtureUnits(measured){
  validate(z.int().min(0).max(10000000),measured);
  return 1+Math.floor((measured+99)/100);
}

const schema=`
  CREATE TABLE IF NOT EXISTS campaign(
    id INTEGER PRIMARY KEY CHECK(id=1), rules TEXT NOT NULL, enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
  ) STRICT;
  CREATE TABLE IF NOT EXISTS reservations(
    id TEXT PRIMARY KEY, tenant TEXT NOT NULL, owner TEXT NOT NULL, agent TEXT NOT NULL, provider TEXT NOT NULL,
    request TEXT NOT NULL, intent TEXT NOT NULL, consent TEXT NOT NULL, calls INTEGER NOT NULL CHECK(calls BETWEEN 1 AND 120),
    ceiling INTEGER NOT NULL CHECK(ceiling>0), settled INTEGER CHECK(settled>=0 AND settled<=ceiling),
    state TEXT NOT NULL CHECK(state IN ('RESERVED','UNCERTAIN','SUCCEEDED','FAILED','RETRY_ALLOWED')),
    created INTEGER NOT NULL, UNIQUE(owner,request), UNIQUE(owner,consent),
    CHECK((state IN ('RESERVED','UNCERTAIN'))=(settled IS NULL))
  ) STRICT;
  CREATE UNIQUE INDEX IF NOT EXISTS one_trial ON reservations(owner) WHERE state!='RETRY_ALLOWED';
  CREATE TABLE IF NOT EXISTS attempts(
    id TEXT PRIMARY KEY, reservation TEXT NOT NULL REFERENCES reservations(id), ordinal INTEGER NOT NULL,
    event TEXT UNIQUE, measured INTEGER CHECK(measured>=0), units INTEGER CHECK(units>=1),
    UNIQUE(reservation,ordinal), CHECK((event IS NULL)=(units IS NULL) AND (event IS NULL)=(measured IS NULL))
  ) STRICT;
  CREATE TABLE IF NOT EXISTS history(
    seq INTEGER PRIMARY KEY, at INTEGER NOT NULL, reservation TEXT REFERENCES reservations(id),
    action TEXT NOT NULL, reference TEXT, units INTEGER
  ) STRICT;
  CREATE TRIGGER IF NOT EXISTS history_no_edits BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT,'IMMUTABLE'); END;
  CREATE TRIGGER IF NOT EXISTS history_no_deletes BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT,'IMMUTABLE'); END;
`;

export function openLedger(file,limits,{now=Date.now}={}){
  const rules=validate(config,limits);
  const db=new DatabaseSync(file);
  const row=(s,...args)=>db.prepare(s).get(...args);
  const run=(s,...args)=>db.prepare(s).run(...args);
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value;}
    catch(error){db.exec('ROLLBACK');throw error;}
  }
  try{
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
    atomic(()=>{
      db.exec(schema);
      const packed=JSON.stringify(rules);
      run('INSERT OR IGNORE INTO campaign(id,rules,enabled) VALUES(1,?,0)',packed);
      if(row('SELECT rules FROM campaign WHERE id=1').rules!==packed)fail('CAMPAIGN_RULES_MISMATCH');
    });
  }catch(e){db.close();throw e;}
  function log(action,id=null,ref=null,value=null){
    run('INSERT INTO history(at,reservation,action,reference,units) VALUES(?,?,?,?,?)',now(),id,action,ref,value);
  }
  const enabled=()=>row('SELECT enabled FROM campaign WHERE id=1').enabled===1;
  function own(actor,ticket){
    const {tenant,owner,agent}=validate(actorShape,actor);
    const r=row('SELECT * FROM reservations WHERE id=? AND tenant=? AND owner=? AND agent=?',
      validate(uid,ticket),tenant,owner,agent);
    return r||fail('RESERVATION_UNAVAILABLE');
  }
  function balance(filter='',...params){
    // Filter strings are private constants, never supplied by a caller.
    const {held,spent}=row('SELECT coalesce(sum(CASE WHEN settled IS NULL THEN ceiling ELSE 0 END),0) held,'+
      'coalesce(sum(settled),0) spent FROM reservations '+filter,...params);
    return {held,spent};
  }
  function status(actor,ticket){
    const r=own(actor,ticket);
    const {attempts,unconfirmed}=row('SELECT count(*) attempts,count(*)-count(event) unconfirmed FROM attempts WHERE reservation=?',ticket);
    return {ticket,state:r.state,held:r.settled===null?r.ceiling:0,spent:r.settled,attempts,unconfirmed};
  }
  function reserve(actor,request){
    const {tenant,owner,agent}=validate(actorShape,actor);
    const {request:key,intent,consent,provider,calls}=validate(requestShape,request);
    return atomic(()=>{
      if(!enabled())fail('PILOT_STOPPED');
      if(calls>rules.maxCalls)fail('RUN_CAP');
      const ceiling=calls*rules.maxUnitsPerCall;
      const existing=row('SELECT * FROM reservations WHERE owner=? AND (request=? OR consent=?)',owner,key,consent);
      if(existing)fail('DUPLICATE_REQUEST');
      if(row("SELECT 1 FROM reservations WHERE owner=? AND state!='RETRY_ALLOWED'",owner))fail('TRIAL_UNAVAILABLE');
      for(const [code,cap,{held,spent}] of [
        ['GLOBAL',rules.globalUnits,balance()],
        ['PROVIDER',rules.providerUnits,balance('WHERE provider=?',provider)],
        ['IDENTITY',rules.identityUnits,balance('WHERE owner=?',owner)],
        ['AGENT',rules.agentUnits,balance('WHERE tenant=? AND agent=?',tenant,agent)]
      ])if(held+spent+ceiling>cap)fail(code+'_CAP');
      const ticket=randomUUID();
      run("INSERT INTO reservations VALUES(?,?,?,?,?,?,?,?,?,?,NULL,'RESERVED',?)",
        ticket,tenant,owner,agent,provider,key,intent,consent,calls,ceiling,now());
      log('RESERVE',ticket,null,ceiling);
      return status(actor,ticket);
    });
  }
  function dispatch(actor,ticket,ordinal){
    validate(z.int().min(1).max(120),ordinal);
    return atomic(()=>{
      const r=own(actor,ticket);
      if(!enabled())fail('PILOT_STOPPED');
      if(r.state!=='RESERVED'||ordinal>r.calls)fail('ATTEMPT_DENIED');
      if(row('SELECT id FROM attempts WHERE reservation=? AND ordinal=?',ticket,ordinal))fail('ALREADY_DISPATCHED');
      const id=randomUUID();
      run('INSERT INTO attempts(id,reservation,ordinal) VALUES(?,?,?)',id,ticket,ordinal);
      log('DISPATCH',ticket,id);
      return id;
    });
  }
  // Internal reconciliation, never an agent tool. Unknown usage keeps the
  // entire hold until the operator supplies a confirmed event.
  function acknowledge(actor,ticket,attempt,event,measured){
    validate(uid,attempt);validate(uid,event);
    const units=fixtureUnits(measured);
    return atomic(()=>{
      const r=own(actor,ticket);
      const a=row('SELECT * FROM attempts WHERE reservation=? AND id=?',ticket,attempt);
      if(!a)fail('ATTEMPT_UNAVAILABLE');
      if(a.event===event&&a.measured===measured)return {duplicate:true,units};
      if(a.event||row('SELECT id FROM attempts WHERE event=?',event))fail('EVENT_CONFLICT');
      if(!['RESERVED','UNCERTAIN'].includes(r.state)||units>rules.maxUnitsPerCall)fail('USAGE_REQUIRES_REVIEW');
      run('UPDATE attempts SET event=?,units=?,measured=? WHERE id=?',event,units,measured,attempt);
      log('ACKNOWLEDGE',ticket,attempt,units);
      return {duplicate:false,units};
    });
  }
  function finish(actor,ticket,successful){
    validate(z.boolean(),successful);
    return atomic(()=>{
      const r=own(actor,ticket);
      const {attempts,unconfirmed}=status(actor,ticket);
      if(r.settled!==null){
        if((r.state==='SUCCEEDED')!==successful)fail('OUTCOME_CONFLICT');
        return status(actor,ticket);
      }
      if(unconfirmed){
        if(r.state!=='UNCERTAIN'){
          run("UPDATE reservations SET state='UNCERTAIN' WHERE id=?",ticket);
          log('HOLD_FOR_REVIEW',ticket);
        }
        return status(actor,ticket);
      }
      if(successful&&!attempts)fail('NO_ATTEMPT');
      const units=row('SELECT coalesce(sum(units),0) units FROM attempts WHERE reservation=?',ticket).units;
      const state=successful?'SUCCEEDED':'FAILED';
      run('UPDATE reservations SET state=?,settled=? WHERE id=?',state,units,ticket);
      log(state,ticket,null,units);
      log('RELEASE',ticket,null,r.ceiling-units);
      return status(actor,ticket);
    });
  }
  const operator={
    setEnabled(flag){
      validate(z.boolean(),flag);
      atomic(()=>{run('UPDATE campaign SET enabled=? WHERE id=1',Number(flag));log(flag?'START':'STOP');});
    },
    allowRetry(actor,ticket){
      return atomic(()=>{
        const r=own(actor,ticket);
        if(r.state!=='FAILED'||row("SELECT 1 FROM reservations WHERE owner=? AND state='RETRY_ALLOWED'",r.owner))
          fail('RETRY_DENIED');
        run("UPDATE reservations SET state='RETRY_ALLOWED' WHERE id=?",ticket);
        log('ALLOW_ONE_RETRY',ticket);
      });
    },
    overview:()=>({enabled:enabled(),...balance(),limit:rules.globalUnits}),
    history:()=>db.prepare('SELECT * FROM history ORDER BY seq').all(),
    pending:()=>db.prepare("SELECT id,state,ceiling,created FROM reservations WHERE settled IS NULL ORDER BY created").all(),
    inspect(ticket){
      validate(uid,ticket);
      const actor=row('SELECT tenant,owner,agent FROM reservations WHERE id=?',ticket);
      if(!actor)fail('RESERVATION_UNAVAILABLE');
      return {actor:{...actor},attempts:db.prepare('SELECT * FROM attempts WHERE reservation=? ORDER BY ordinal').all(ticket)};
    },
    acknowledge,finish
  };
  function quote(calls){
    validate(z.int().min(1).max(rules.maxCalls),calls);
    return {calls,maximumFixtureUnits:calls*rules.maxUnitsPerCall,tariff:'simulated-units/1'};
  }
  return Object.freeze({operator:Object.freeze(operator),quote,reserve,dispatch,status,close:()=>db.close()});
}
