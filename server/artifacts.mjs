import { z } from 'zod';
import { statuses, limits } from '../public_src/next/index.js';
import { POLICY } from '../public_src/next/decision.js';
import { modes } from '../public_src/next/plan.js';

// Wire shapes. Relations, offsets, coverage arithmetic and replay are also
// checked against the source in the portable engine. No Zod in the browser.
const obj = z.strictObject;
const list = z.array;
const string = z.string();
export const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
export const count = z.int().nonnegative();
export const day = z.iso.date();
export const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const reference = z.string().regex(/^[A-Za-z0-9_-]{1,64}:[1-9]\d{0,5}$/);
export const token = z.string().regex(/^[a-f0-9]{48}$/);
export const mode = z.enum(modes);
const positive = z.int().positive();
const claimId = z.string().regex(/^c[1-9]\d*$/);
const evidenceId = z.string().regex(/^c[1-9]\d*\.[1-9]\d*$/);
const method = z.enum(['rule','model']);
const trust = z.literal('untrusted_document');
const hashScope = z.enum(['utf8_text','declared_file_bytes']);
const kind = z.enum(['paraphrase','quote','summary']);
const status = z.enum(statuses);
const evidenceRelation = z.enum(['SUPPORTS','CONTRADICTS','PARTIALLY_SUPPORTS','QUALIFIES']);
const relation = evidenceRelation.or(z.enum(['QUARANTINED','UNRELATED']));
const score = z.number().min(0).max(1);
const scores = z.record(z.string().regex(/^[A-Za-z][\w.-]{0,62}$/),score);
const part = count.max(63).nullable();
const position = {start:count,end:positive};
const location = {page:positive.nullable(),paragraph:positive.nullable(),section:string.nullable()};
const rect = obj({x:score,y:score,width:score.positive(),height:score.positive()});
const span = obj({...position,...location,rects:list(rect).max(256)});
const docInfo = {
  id,version:digest,sha256:digest,textHash:digest,hashScope,extractor:string,layoutHash:digest,
  offsetUnit:z.literal('utf16'),active:z.boolean(),validFrom:day.nullable(),validTo:day.nullable(),
  derivedFrom:list(id).max(limits.documents),lineage:id
};
const docMetadata = obj({...docInfo,name:string,normalizedHash:digest,
  extractionWarnings:list(string),fragmentCount:count});
const document = docMetadata.extend({text:string,spans:list(span)});
const fragmentMetadata = obj({id:reference,documentId:id,version:digest,...location,...position,
  line:positive,rects:list(rect).max(256),active:z.boolean()});
const fragment = fragmentMetadata.extend({text:string});
const provider = obj({id:string,version:string,method,calibrated:z.literal(false)});
export const coverage = obj({total:count,evaluated:count,previewOnly:count,skipped:count,
  complete:z.boolean(),fraction:score.nullable()});
const sensitivity = obj({lineage:id,without:status,changed:z.boolean()});
const evidence = obj({id:evidenceId,fragmentId:reference,documentId:id,version:digest,lineage:id,
  relation:evidenceRelation,part,method,scores,quote:string.min(1),...location,...position,line:positive,
  sourceTrust:trust,quoteKind:z.literal('verbatim_extracted_text')});
const claim = obj({
  id:claimId,text:string,kind,parts:list(string),citations:list(string),verifiable:z.boolean(),
  start:count.nullable(),end:positive.nullable(),status,evidence:list(evidence),coverage,reasons:list(string),
  citationChecks:list(obj({reference:string,status:z.enum(['UNKNOWN','UNSUPPORTED','INCOMPLETE','CONTRADICTED','VALID']),
    evidenceIds:list(evidenceId)})),supportingLineages:count,sensitivity:list(sensitivity)
});
function observation(fields) {
  return z.union([
    obj({...fields,relation,scores,tokens:count.nullable(),choice:string.nullable(),cached:z.boolean(),
      matches:list(obj({relation,...position,part})).max(100)}),
    obj({...fields,error:z.enum(['BUDGET_EXHAUSTED','PROVIDER_TIMEOUT','PROVIDER_ERROR'])})
  ]);
}
const trace = observation({claimId,fragmentId:reference,method});
const preview = observation({id:string,claimId,members:list(reference)});
const node = obj({id:string,type:z.enum(['Answer','Document','DocumentVersion','ExternalSource','Page',
  'Fragment','Claim','Evaluation','Evidence']),label:string,ref:string.nullable()});
const edge = obj({id:string,from:string,to:string,type:evidenceRelation.or(z.enum(['VERSION_OF','DERIVED_FROM',
  'PART_OF','CONTAINS','ASSESSES','CITES','DEPENDS_ON'])),
  origin:z.enum(['extracted','declared','parsed','policy','rule','model']),ref:string.nullable()});
const graph = obj({schema:z.literal('tracedocs.graph.v1'),nodes:list(node),edges:list(edge)});
const review = obj({kind:z.literal('review_candidate'),method:z.enum(['bm25/1','olfi/1']),
  rank:positive,score:z.number().positive(),relation:z.null(),claimId,fragmentId:reference,version:digest,
  sourceTrust:trust,features:obj({bm25:score,character:z.number(),terms:score,bigrams:score,context:score}).optional()});
export const sectionItems = {
  claims:claim.omit({evidence:true}).extend({evidenceCount:count}),
  documents:docMetadata,fragments:fragmentMetadata,
  evidence:evidence.extend({claimId}),sensitivity:sensitivity.extend({claimId}),
  trace,previews:preview,nodes:node,edges:edge,review
};
const identity = {policy:z.literal(POLICY),createdAt:z.iso.datetime(),asOf:day.nullable(),mode,provider,auditId:digest};
export const audit = obj({
  schema:z.literal('tracedocs.audit.v1'),...identity,inputHash:digest,
  budget:obj({maxCalls:count,concurrency:positive,retries:count,timeoutMs:positive}),
  plan:obj({mode,fragments:count,verifiableClaims:count,pairs:count,discoveryCalls:count,
    maxCallsWithoutRetries:count,estimatedCost:z.null(),inputTokens:z.null()}),
  answer:string.nullable(),documents:list(document).min(1).max(limits.documents),
  fragments:list(fragment).max(limits.fragments),warnings:list(string),sourceTrust:trust,
  claims:list(claim).min(1).max(limits.claims),trace:list(trace).max(limits.pairs),previews:list(preview),coverage,
  metrics:obj({calls:count,cacheHits:count,retries:count,failures:count,tokens:count.nullable(),
    reportedTokens:count,callsWithTokens:count,cost:z.null(),latencyMs:z.number().nonnegative()}),graph
});
export const receipt = obj({
  schema:z.literal('tracedocs.receipt.v1'),...identity,claim,
  documents:list(obj({...docInfo,length:positive})).min(1).max(limits.documents),
  trust,integrity:z.literal('sha256-canonical-json-v1'),calibrated:z.literal(false),digest
});
export const exportRequest = z.union([
  obj({handle:token,format:z.enum(['json','annotations']).optional()}),
  obj({handle:token,format:z.literal('receipt'),claimId})
]);
const textIri = z.string().regex(/^ni:\/\/\/sha-256;[a-zA-Z0-9_-]{43}$/);
const selectors = z.tuple([
  obj({type:z.literal('TextQuoteSelector'),exact:string,prefix:string.optional(),suffix:string.optional()}),
  obj({type:z.literal('TextPositionSelector'),...position})
]);
export const annotations = list(obj({
  '@context':z.tuple([z.literal('http://www.w3.org/ns/anno.jsonld'),obj({
    prov:z.literal('http://www.w3.org/ns/prov#'),td:z.literal('https://github.com/Milothik/TraceDocs#')})]),
  id:z.string().regex(/^urn:uuid:[a-f0-9-]{36}$/),type:z.literal('Annotation'),motivation:z.literal('assessing'),
  body:obj({type:z.literal('TextualBody'),format:z.literal('text/plain'),value:string,
    'td:claimId':claimId,'td:kind':kind,'td:status':status}),
  target:obj({type:z.literal('SpecificResource'),source:textIri,selector:selectors,
    'td:documentId':id,'td:version':digest,'td:fragmentId':reference,'td:utf16Start':count,
    'td:utf16End':positive,'td:extractor':string,'td:sha256':digest,'td:hashScope':hashScope,
    'td:lineage':id,'td:page':positive.optional(),'td:line':positive.optional()}),
  'td:relation':evidenceRelation,'td:sourceTrust':trust,'td:evidenceId':evidenceId,
  'prov:wasDerivedFrom':obj({type:z.literal('prov:Entity'),'td:auditId':digest,
    'td:createdAt':z.iso.datetime(),'td:policy':z.literal(POLICY),'td:mode':mode,'td:asOf':day.optional(),
    'td:complete':z.boolean(),'td:evaluated':count,'td:total':count,
    'prov:wasGeneratedBy':obj({type:z.literal('prov:Activity'),'td:method':method,
      'prov:used':obj({id:textIri,type:z.literal('prov:Entity')}),
      'prov:wasAssociatedWith':obj({type:z.literal('prov:SoftwareAgent'),'td:provider':string,'td:version':string})})})
}));
