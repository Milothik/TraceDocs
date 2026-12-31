import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { makeFixture } from './fixtures.mjs';
import { openLedger } from './ledger.mjs';
import { demoBudget,planTrial,runTrial } from './trial.mjs';
import { replayAudit } from '../../public_src/next/index.js';

const h=await makeFixture();
const ledger=openLedger(':memory:',demoBudget);
const network=globalThis.fetch;
let attempts=0,client;
globalThis.fetch=async()=>{attempts++;throw new Error('Network disabled');};
try{
  const owner=await h.login();
  const g=h.identity.grant(owner,'fixture-agent',['evidence:estimate','trial:run']);
  const accessToken=await h.accessToken(g);
  client=await h.connect(accessToken);
  const visible=(await client.listTools()).tools.map(t=>t.name).sort();
  assert.deepEqual(visible,['estimate_evaluation_cost','inspect_collection']);
  const access=await h.identity.authorize(accessToken);
  ledger.operator.setEnabled(true);
  const plan=await planTrial(ledger);
  const consent=h.identity.approve(owner,g.grant,plan.planId);
  const result=await runTrial(ledger,access,{consent,acceptedPlan:plan.planId,requestId:randomUUID()});
  const {report,meter}=result;
  const replay=await replayAudit(report);
  const retry=h.identity.approve(owner,g.grant,plan.planId);
  await assert.rejects(runTrial(ledger,access,{consent:retry,acceptedPlan:plan.planId,requestId:randomUUID()}),
    /TRIAL_UNAVAILABLE/);
  const evidence=report.claims[0].evidence[0];
  assert.equal(report.documents[0].text.slice(evidence.start,evidence.end),evidence.quote);
  assert.equal(attempts,0);
  assert.equal(report.provider.id,'simulated-jev');
  h.identity.logout(owner);
  await assert.rejects(h.identity.authorize(accessToken),/ACCESS_DENIED/);
  console.log(JSON.stringify({simulated:true,networkAttempts:attempts,money:null,
    protocol:client.getNegotiatedProtocolVersion(),visible,planId:plan.planId,maximumFixtureUnits:plan.maximumFixtureUnits,
    settledFixtureUnits:meter.spent,releasedFixtureUnits:plan.maximumFixtureUnits-meter.spent,
    provider:report.provider,coverage:report.coverage,status:report.claims[0].status,quote:evidence.quote,
    replay:replay.status,secondTrial:'DENIED',grantAfterLogout:'DENIED'},null,2));
}finally{
  await client?.close();
  await h.close();
  ledger.close();
  globalThis.fetch=network;
}
