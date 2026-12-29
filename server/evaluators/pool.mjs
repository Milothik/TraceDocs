import { createHash } from 'node:crypto';
import { verifyAnswer, estimateEvaluationCost } from '../../public_src/next/index.js';
import { planFor, ProfileError, maxJevCalls, maxPairs, runReceipt, timeoutMs } from './catalog.mjs';
import { configuredJev } from './jev.mjs';

// Compatibility boundary for the single-owner Node server. No database or
// multi-user promises. Planned requests can be rejected on replay but an
// in-memory process cannot make a durable billing guarantee.
export function createEvaluatorPool({apiKey,jevCeiling=0,requester,allowJevPreview=false}={}){
  const limit=Number.isSafeInteger(jevCeiling)&&jevCeiling>0?Math.min(jevCeiling,5000):0;
  let remaining=limit;
  const settings={enabled:Boolean(apiKey&&limit),allowPreview:allowJevPreview===true};
  const seen=new Set();

  function takeKey(principal,id){
    const digest=createHash('sha256').update(JSON.stringify([principal,id])).digest('hex');
    if(seen.has(digest))throw new ProfileError('DUPLICATE_REQUEST',409);
    if(seen.size>=10000)throw new ProfileError('REQUEST_REGISTRY_FULL',429);
    seen.add(digest);
  }

  async function estimate(args){
    const work=await estimateEvaluationCost(args);
    // Keep the original result byte shape unless callers opt into a selection.
    if(!['provider','model','maxCalls','retain'].some(k=>args[k]!==undefined))return work;
    return {...work,proposal:await planFor(args,work,settings)};
  }

  async function run(args,{principal,signal,onProgress}){
    const work=await estimateEvaluationCost(args);
    if(work.pairs>maxPairs)throw new ProfileError('SERVER_PAIR_LIMIT',413);
    const plan=await planFor(args,work,settings);
    const explicit=['model','acceptedPlan','idempotencyKey'].some(k=>args[k]!==undefined);
    if(explicit&&(!args.model||!args.idempotencyKey||args.acceptedPlan!==plan.planId))
      throw new ProfileError('PLAN_MISMATCH',409);
    if(plan.status==='PREVIEW_DISABLED')throw new ProfileError('PREVIEW_DISABLED',403);
    signal?.throwIfAborted();

    let provider,reserved=0;
    const counts=new Map();
    if(args.provider==='jev'){
      if(!settings.enabled||!remaining)throw new ProfileError('JEV_DISABLED_OR_EXHAUSTED',403);
      if(!args.maxCalls||args.maxCalls>maxJevCalls||args.maxCalls>remaining)
        throw new ProfileError('INVALID_JEV_BUDGET');
      provider=configuredJev({apiKey,requester,profile:plan.profile,counts,attempt(){
        if(reserved<=0)throw new ProfileError('BUDGET_EXHAUSTED');
        reserved--;
      }});
    }
    // No await between the balance check, per-principal key and reservation.
    if(explicit)takeKey(principal,args.idempotencyKey);
    if(provider){reserved=args.maxCalls;remaining-=reserved;}
    try{
      const report=await verifyAnswer({...args,provider,signal,onProgress,timeoutMs});
      signal?.throwIfAborted();
      if(!provider&&explicit){
        const {calls,failures}=report.metrics;
        if(calls>failures)counts.set('OK',calls-failures);
        if(failures)counts.set('INVALID_RESPONSE',failures);
      }
      return {report,...(explicit?{receipt:runReceipt(plan,report,counts)}:{})};
    }finally{
      // Only unattempted calls return to the pool. A timeout is an attempt.
      remaining+=reserved;
    }
  }
  return {estimate,run};
}
