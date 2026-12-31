// Public plans are descriptions, never credentials. The process owner selects
// transports. A request cannot supply a URL, key, custom prompt or price.
import { z } from 'zod';
import { localProvider } from '../../public_src/next/local.js';
import { sha256 } from '../../public_src/next/source.js';
import { canonical } from '../../public_src/next/receipt.js';
import { POLICY } from '../../public_src/next/decision.js';

const count=z.int().nonnegative();
const digest=z.string().regex(/^[a-f0-9]{64}$/);
export const providerName=z.enum(['local','jev']);
export const modelName=z.enum(['local-rules-1.1','jev-1.14.0','jev-1.16.0']);
export const selector={
  provider:providerName.optional(),model:modelName.optional(),maxCalls:count.max(100000).optional()
};
export const consent={
  acceptedPlan:digest.optional(),
  idempotencyKey:z.string().regex(/^[a-zA-Z0-9_-]{16,96}$/).optional()
};
export const maxPairs=20000;
export const maxJevCalls=120;
export const timeoutMs=20000;
export const maxMessageBytes=65536;
const localModel='local-rules-'+localProvider.version;
const jevStable='jev-1.14.0',jevPreview='jev-1.16.0';

const profileSchema=z.strictObject({
  provider:providerName,model:modelName,adapterVersion:z.string(),credentialMode:z.enum(['none','operator']),
  recipient:z.enum(['this_process','api.typesafe.ai']),residency:z.enum(['local','provider_global']),
  capabilities:z.array(z.enum(['full','preview','literal_spans','choice','noul'])),
  meteringUnit:z.enum(['local_evaluations','reported_input_tokens']),
  priceTable:z.string().nullable(),maxRequestBytes:count.nullable(),maxResponseBytes:count.nullable(),
  timeoutMs:count.nullable(),maxPairs:count,maxCallsPerRequest:count,calibrated:z.literal(false)
});
function define(fields){
  const profile=profileSchema.parse({...fields,maxPairs,calibrated:false});
  Object.freeze(profile.capabilities);
  return Object.freeze(profile);
}
const jevFields={provider:'jev',adapterVersion:'choice-1',credentialMode:'operator',
  recipient:'api.typesafe.ai',residency:'provider_global',capabilities:['full','preview','choice','noul'],
  meteringUnit:'reported_input_tokens',priceTable:'typesafe-global-list-2026-12-29',
  maxRequestBytes:maxMessageBytes,maxResponseBytes:maxMessageBytes,timeoutMs,maxCallsPerRequest:maxJevCalls};
const registry=new Map([
  [localModel,define({provider:'local',model:localModel,adapterVersion:localProvider.version,credentialMode:'none',
    recipient:'this_process',residency:'local',capabilities:['full','preview','literal_spans'],
    meteringUnit:'local_evaluations',priceTable:null,maxRequestBytes:null,maxResponseBytes:null,
    timeoutMs:null,maxCallsPerRequest:100000})],
  [jevStable,define({...jevFields,model:jevStable})],
  [jevPreview,define({...jevFields,model:jevPreview})]
]);

export class ProfileError extends Error {
  constructor(code,status=400){super(code);this.status=status;}
}
export function selectProfile({provider='local',model}){
  const selected=registry.get(model??(provider==='local'?localModel:jevStable));
  if(!selected||selected.provider!==provider)throw new ProfileError('PROVIDER_MODEL_MISMATCH');
  return selected;
}

export const proposal=z.strictObject({
  schema:z.literal('tracedocs.evaluation-plan.v1'),planId:digest,profile:profileSchema,
  status:z.enum(['AVAILABLE','DISABLED','OVER_PAIR_LIMIT','PREVIEW_DISABLED']),
  callCeiling:count,remoteCallCeiling:count,maySkipPairs:z.boolean(),documentTransmission:z.array(z.string()),
  priceBasis:z.enum(['local','usage_unknown']),automaticFallback:z.literal(false),retentionMinutes:z.union([z.literal(0),z.literal(15)])
});

// Hash input and the actual ceilings, not a mutable account balance. This is a
// consistency check. It conveys no authority, payment consent or user identity.
export async function planFor(args,work,{enabled=false,allowPreview=false}={}){
  const profile=selectProfile(args),remote=profile.provider==='jev';
  if(remote && args.maxCalls!==undefined && (!args.maxCalls || args.maxCalls>maxJevCalls))
    throw new ProfileError('INVALID_JEV_BUDGET');
  const requested=args.maxCalls??profile.maxCallsPerRequest;
  const callCeiling=Math.min(work.maxCallsWithoutRetries,requested);
  const status=work.pairs>maxPairs?'OVER_PAIR_LIMIT'
    :profile.model===jevPreview&&!allowPreview?'PREVIEW_DISABLED':remote&&!enabled?'DISABLED':'AVAILABLE';
  const fields={schema:'tracedocs.evaluation-plan.v1',profile,status,callCeiling,
    remoteCallCeiling:remote?callCeiling:0,maySkipPairs:callCeiling<work.maxCallsWithoutRetries||work.discoveryCalls>0,
    documentTransmission:remote?['assertion',...(work.discoveryCalls?['grouped_previews']:[]),'extracted_passage']:[],
    priceBasis:remote?'usage_unknown':'local',automaticFallback:false,retentionMinutes:args.retain?15:0};
  const commitment={policy:POLICY,documents:args.documents,asOf:args.asOf??null,answer:args.answer??null,
    claims:args.claims??null,mode:work.mode,requested,fields};
  return proposal.parse({...fields,planId:await sha256(canonical(commitment))});
}

export const executionReceipt=z.strictObject({
  schema:z.literal('tracedocs.evaluation-run.v1'),planId:digest,auditId:digest,profile:profileSchema,
  callCeiling:count,attempts:count,remoteAttempts:count,failures:count,reportedInputTokens:count.nullable(),
  cost:z.null(),latencyMs:z.number().nonnegative(),unexaminedPairs:count,automaticFallback:z.literal(false),
  outcomes:z.array(z.strictObject({code:z.enum(['OK','RATE_LIMITED','UNAVAILABLE','TIMEOUT','INVALID_RESPONSE','CANCELLED']),
    count:count})),complete:z.boolean()
});
export function runReceipt(plan,report,counts){
  const {metrics,coverage}=report,remote=plan.profile.provider==='jev';
  return executionReceipt.parse({schema:'tracedocs.evaluation-run.v1',planId:plan.planId,
    auditId:report.auditId,profile:plan.profile,callCeiling:plan.callCeiling,attempts:metrics.calls,
    remoteAttempts:remote?metrics.calls:0,failures:metrics.failures,reportedInputTokens:remote?metrics.tokens:null,
    cost:null,latencyMs:metrics.latencyMs,unexaminedPairs:coverage.total-coverage.evaluated,
    outcomes:[...counts].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([code,count])=>({code,count})),
    complete:coverage.complete&&!report.claims.some(c=>c.status==='EVALUATION_INCOMPLETE'),
    automaticFallback:false});
}
