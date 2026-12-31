import { randomUUID } from 'node:crypto';
import { createJevProvider,estimateEvaluationCost,verifyAnswer } from '../../public_src/next/index.js';
import { canonical } from '../../public_src/next/receipt.js';
import { sha256 } from '../../public_src/next/source.js';

// Only this frozen pair can enter the trial simulator. No arbitrary customer
// text, transport, credential or model can be supplied through the interface.
const claim='The policy keeps files for 90 days.';
const conflict='The policy keeps files for 30 days.';
const neutral='The help desk opens on Fridays.';
const input={documents:[{id:'p',name:'Fictional policy',text:conflict+'\n'+neutral}],
  claims:[{text:claim,citations:['p:1']}],mode:'audit'};
const model='jev-1.14.0';
export const demoBudget=Object.freeze({
  globalUnits:24,providerUnits:24,identityUnits:18,agentUnits:24,maxCalls:2,maxUnitsPerCall:6
});

export async function planTrial(ledger){
  const work=await estimateEvaluationCost(input);
  const fields={schema:'tracedocs.fixture-trial-plan.v1',simulated:true,
    recipient:'in_memory_fixture',model,adapter:'simulated-jev/choice-1',retentionMinutes:0,
    pairs:work.pairs,...ledger.quote(work.maxCallsWithoutRetries),money:null};
  return {...fields,planId:await sha256(canonical({fields,input}))};
}

function answer(passage){
  const positive=passage===conflict;
  const probabilities={supports:0,contradicts:positive?.95:.01,partial:.01,qualifies:.01,unrelated:positive?.03:.97};
  return {model,usage:{input_tokens:positive?120:80},answers:{
    verdict:{type:'choice',choice:positive?'contradicts':'unrelated',confidence:positive?.95:.97,probabilities},
    prompt_injection:{type:'noul',noul:0}}};
}

export async function runTrial(ledger,authorization,{acceptedPlan,consent,requestId},scenario='complete'){
  const plan=await planTrial(ledger);
  if(!['complete','unknown','malformed','stopped'].includes(scenario)||acceptedPlan!==plan.planId)
    throw new Error('PLAN_MISMATCH');
  const commitments=authorization.consume(consent,acceptedPlan,requestId);
  const {actor}=authorization;
  const {ticket}=ledger.reserve(actor,{...commitments,provider:'fixture-jev',calls:plan.calls});
  let ordinal=0,stopped=false;
  const adapter=createJevProvider({apiKey:'synthetic-non-credential',model,
    // This function handles the request in memory and never fetches a URL.
    async request(_,opts){
      authorization.check('trial:run');
      if(stopped)throw new Error('STOPPED');
      const body=JSON.parse(opts.body);
      if(body.model!==model||body.state.assertion!==claim||
        ![conflict,neutral].includes(body.state.passage))throw new Error('UNEXPECTED_INPUT');
      const attempt=ledger.dispatch(actor,ticket,++ordinal);
      if(scenario==='unknown'){stopped=true;throw new Error('INDETERMINATE');}
      const response=answer(body.state.passage);
      ledger.operator.acknowledge(actor,ticket,attempt,randomUUID(),response.usage.input_tokens);
      if(scenario==='stopped')ledger.operator.setEnabled(false);
      if(scenario==='malformed'){stopped=true;return Response.json({model});}
      return Response.json(response);
    }});
  // The actual Jev parser is exercised but no receipt may imply paid inference.
  const provider={...adapter,id:'simulated-jev',version:model+'/choice-1-fixture'};
  let report,ok=false,meter;
  try{
    report=await verifyAnswer({...input,provider,concurrency:1,maxCalls:plan.calls,signal:authorization.signal});
    authorization.check('trial:run');
    ok=report.coverage.complete&&report.coverage.evaluated===plan.pairs&&!report.metrics.failures;
  }finally{meter=ledger.operator.finish(actor,ticket,ok);}
  return {simulated:true,planId:plan.planId,meter,report};
}
