import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { makeFixture } from '../experiments/pilot/fixtures.mjs';
import { openLedger } from '../experiments/pilot/ledger.mjs';
import { demoBudget,planTrial,runTrial } from '../experiments/pilot/trial.mjs';

test('the offline trial demonstration replays a real audit with a scripted response', {timeout:30000},async()=>{
  const {stdout}=await promisify(execFile)(process.execPath,['experiments/pilot/demo.mjs']);
  const result=JSON.parse(stdout);
  assert(result.simulated);
  assert.equal(result.networkAttempts,0);
  assert.equal(result.money,null);
  assert.equal(result.maximumFixtureUnits,12);
  assert.equal(result.settledFixtureUnits,5);
  assert.equal(result.releasedFixtureUnits,7);
  assert.equal(result.status,'CONTRADICTED');
  assert.equal(result.replay,'MATCH');
  assert.equal(result.secondTrial,'DENIED');
  assert.equal(result.grantAfterLogout,'DENIED');
  assert.doesNotMatch(stdout,/synthetic-verifier|synthetic-non-credential|Bearer |private_key|idToken|cookie/);
});

test('one-use consent is bound to the exact plan, subject, grant, scope and lifetime',async t=>{
  const h=await makeFixture();
  const ledger=openLedger(':memory:',demoBudget);
  t.after(async()=>{ledger.close();await h.close();});
  const owner=await h.login();
  const g=h.identity.grant(owner,'fixture-agent',['trial:run','evidence:estimate']);
  const alt=h.identity.grant(owner,'fixture-reviewer',['trial:run']);
  const a=await h.identity.authorize(await h.accessToken(g));
  const b=await h.identity.authorize(await h.accessToken(alt));
  const limited=await h.identity.authorize(await h.accessToken(g,{scope:'evidence:estimate'}));
  const {planId}=await planTrial(ledger);
  const approve=()=>({acceptedPlan:planId,requestId:randomUUID(),consent:h.identity.approve(owner,g.grant,planId)});
  const req=approve();
  ledger.operator.setEnabled(true);
  await assert.rejects(runTrial(ledger,a,{...req,acceptedPlan:'a'.repeat(64)}),/PLAN_MISMATCH/);
  await assert.rejects(runTrial(ledger,b,req),/ACCESS_DENIED/);
  await assert.rejects(runTrial(ledger,limited,req),/ACCESS_DENIED/);
  assert.equal(ledger.operator.overview().spent,0);
  h.advance(61000);
  await assert.rejects(runTrial(ledger,a,req),/ACCESS_DENIED/);
  const valid=approve();
  const results=await Promise.allSettled([runTrial(ledger,a,valid),runTrial(ledger,a,valid)]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  assert.match(results.find(x=>x.status==='rejected').reason.message,/ACCESS_DENIED/);
  assert.equal(ledger.operator.overview().spent,5);
  await assert.rejects(runTrial(ledger,a,approve()),/TRIAL_UNAVAILABLE/);
});

test('partial, malformed and ambiguous outcomes never count as a successful trial',async t=>{
  const h=await makeFixture();
  t.after(()=>h.close());
  for(const [scenario,state,units] of [['unknown','UNCERTAIN',null],['malformed','FAILED',3],['stopped','FAILED',3]]){
    const ledger=openLedger(':memory:',demoBudget);
    t.after(()=>ledger.close());
    const owner=await h.login(scenario);
    const g=h.identity.grant(owner,'fixture-agent',['trial:run']);
    const access=await h.identity.authorize(await h.accessToken(g));
    const {planId}=await planTrial(ledger);
    ledger.operator.setEnabled(true);
    const consent=h.identity.approve(owner,g.grant,planId);
    const {meter,report}=await runTrial(ledger,access,{consent,acceptedPlan:planId,requestId:randomUUID()},scenario);
    assert.equal(report.claims[0].status,'EVALUATION_INCOMPLETE');
    assert.equal(meter.state,state);
    assert.equal(meter.spent,units);
    assert.equal(meter.held,units===null?12:0);
    assert.equal(meter.attempts,1);
    assert.equal(ledger.operator.overview().enabled,scenario!=='stopped');
    assert.doesNotMatch(JSON.stringify(ledger.operator.history()),/policy|files|days|Friday|fixture-agent/);
  }
});
