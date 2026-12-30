// Static artefacts retain the complete report. Agent projections drop
// uncited text and cap each passage list at one entry per side.
import { z } from 'zod';
import { statuses,limits } from '../public_src/next/index.js';
import { categories,impactLimits } from '../public_src/next/impact.js';
import { contextMethods } from '../public_src/next/scope.js';
import { decisions } from '../public_src/next/queue.js';
import { id,reference,digest,count,coverage,day } from './artifacts.mjs';

const text=z.string();
const choices=z.enum(categories);
export const reviewQueue=z.strictObject({schema:z.literal('tracedocs.review-queue.v1'),
  checksum:digest,reviewId:digest,automaticApproval:z.literal(false),
  rows:z.array(z.strictObject({id:z.string().regex(/^r(?:[1-9]\d?|100)$/),category:choices,decision:z.enum(decisions)}))
    .min(1).max(impactLimits.claims)});
const positive=z.int().positive();
const fields={line:positive,page:positive.nullable(),section:text.nullable(),paragraph:positive.nullable(),
  start:count,end:positive,documentId:id,fragmentId:reference,version:digest,quote:text};
const evidence=z.strictObject({...fields,method:z.literal('rule'),
  relation:z.enum(['SUPPORTS','CONTRADICTS','PARTIALLY_SUPPORTS','QUALIFIES'])});
const context=z.strictObject({...fields,method:z.enum(contextMethods),
  relation:z.null()});
const move=z.strictObject({from:reference,to:reference,start:count,end:positive,line:positive,
  method:z.literal('unique_exact_quote'),requiresReview:z.literal(true)});
const doc=z.strictObject({id,name:text,version:digest,sha256:digest,textHash:digest,hashScope:z.enum(['utf8_text','declared_file_bytes']),
  offsetUnit:z.literal('utf16'),extractor:text,validFrom:day.nullable(),validTo:day.nullable(),
  derivedFrom:z.array(id),active:z.boolean(),warnings:z.array(text),fragments:count,characters:count});
const snapshot={documents:z.array(doc),asOf:day.nullable(),warnings:z.array(text),
  fragments:count,characters:count,coverage:z.strictObject({evaluated:count,total:count,complete:z.boolean()}),
  calls:count,reused:count,audits:z.array(digest)};
const version=doc.partial().extend(snapshot);
const projection=z.object(snapshot);
function finding(short){
  const side=z.strictObject({status:z.enum(statuses),coverage,reasons:z.array(text),
    citations:z.array(z.strictObject({reference:text,status:text})),evidenceCount:count,contextCount:count,
    evidence:z.array(evidence).max(short?1:impactLimits.quotesPerSide),
    context:z.array(context).max(short?1:impactLimits.contextPerSide)});
  return z.strictObject({id,category:choices,text,kind:z.enum(['quote','summary','paraphrase']),
    before:side,after:side,moves:z.array(move)});
}
const identity={reviewId:digest,policy:text,rule:text,sourceTrust:z.literal('untrusted_document'),
  provider:z.strictObject({id:text,version:text,method:text,calibrated:z.literal(false)}),
  automaticApproval:z.literal(false),changes:z.strictObject({added:count,removed:count}),
  totals:z.strictObject(Object.fromEntries(categories.map(key=>[key,count])))};
export const impactReport=z.strictObject({schema:z.literal('tracedocs.impact.v1'),...identity,before:version,after:version,
  items:z.array(finding(false)).min(1).max(impactLimits.claims)});
export const impactSummary=z.strictObject({schema:z.literal('tracedocs.impact-summary.v1'),...identity,
  before:projection,after:projection,excerptLimit:z.literal(1),items:z.array(finding(true)).min(1).max(20)});
export function compactImpact(report){
  const limited=side=>({...side,evidence:side.evidence.slice(0,1),context:side.context.slice(0,1)});
  return {...report,schema:'tracedocs.impact-summary.v1',excerptLimit:1,
    items:report.items.map(r=>({...r,before:limited(r.before),after:limited(r.after)}))};
}
export function impactFields(document,assertion){
  const single=z.strictObject({name:document.shape.name.optional(),text:document.shape.text,id:z.literal('policy').optional()});
  const source=z.union([single,z.strictObject({documents:z.array(document).min(1).max(limits.documents)})]);
  return {before:source,after:source,beforeDate:day.nullable().optional(),afterDate:day.nullable().optional(),
    claims:z.array(z.union([assertion.shape.text,assertion])).min(1).max(20)};
}
