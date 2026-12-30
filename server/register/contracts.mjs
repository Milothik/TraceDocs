import {z} from 'zod';
import {categories,currentRule} from '../../public_src/next/impact.js';
import {statuses} from '../../public_src/next/decision.js';
import {registerFormat,registerLimits,entryKinds,dispositions} from '../../public_src/next/registry.js';
import {contextMethods} from '../../public_src/next/scope.js';
import {digest,day,count} from '../artifacts.mjs';

const obj=z.strictObject;
const positive=z.int().positive();
const id=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);
const reference=z.string().regex(/^[A-Za-z0-9_-]{1,64}:[1-9]\d{0,4}$/);
const ids=z.array(id);
const entry=obj({id,kind:z.enum(entryKinds),statement:z.string().min(1).max(2000),
  citations:z.array(reference).max(registerLimits.citations).optional(),
  watch:ids.max(registerLimits.watches).optional(),dependsOn:ids.max(registerLimits.parents).optional()});
const metadata={head:digest,latestHead:digest,sequence:positive,revision:positive,asOf:day,
  reviewId:digest,rule:z.literal(currentRule),sourceTrust:z.literal('untrusted_document'),
  automaticApproval:z.literal(false),authenticityChecked:z.literal(false)};
const blockers=['INCOMPLETE','NO_FULL_SUPPORT','ADVERSE_EVIDENCE','INVALID_CITATION','TRUNCATED','INACTIVE_WATCH','UPSTREAM_PENDING'];
const reasons=['NEW','ENTRY_CHANGED','SOURCE_CHANGED','EDITION_CHANGED','EVIDENCE_CHANGED','UPSTREAM_CHANGED','ELIGIBILITY_CHANGED'];
const row=obj({id,kind:z.enum(entryKinds),state:z.enum(['NEW','RECHECK','REVIEWED','REVISE','ESCALATED','PENDING']),
  blockers:z.array(z.enum(blockers)),modified:positive,stale:z.boolean(),requiresReview:z.boolean(),
  change:obj({sequence:positive,reasons:z.array(z.enum(reasons)),documents:ids,upstream:ids,category:z.enum(categories)}),
  status:z.enum(statuses),category:z.enum(categories),decision:z.enum(dispositions).nullable(),
  decisionSequence:positive.nullable(),decisionHead:digest.nullable(),changeHead:digest});
const at=positive.max(registerLimits.events).optional();
const pin={at,expectedHead:digest.optional()};
const filter=z.enum(['all','stale','pending','changed']);
const totals=obj({evidence:count,context:count,evidenceTotal:count,contextTotal:count,
  evaluated:count,total:count,complete:z.boolean()});
const validity=obj({...metadata,item:row,requestedDate:day,validity:z.enum(
  ['DATE_NOT_ASSESSED','STALE','BLOCKED','REVIEW_REQUIRED','REVIEW_RECORDED']),
  dependsOn:ids,watch:ids,causePath:ids,before:totals,after:totals});
const read={id,side:z.enum(['before','after']),kind:z.enum(['evidence','context']),index:count.max(5)};
const result=obj({...metadata,...read,statement:z.string(),source:obj({
  method:z.enum(['rule',...contextMethods]),relation:z.enum(['SUPPORTS','CONTRADICTS','PARTIALLY_SUPPORTS','QUALIFIES']).nullable(),
  documentId:id,fragmentId:reference,version:digest,quote:z.string(),line:positive,page:positive.nullable(),
  section:z.string().nullable(),paragraph:positive.nullable(),start:count,end:positive,
  asOf:day,sha256:digest,hashScope:z.enum(['declared_file_bytes','utf8_text']),offsetUnit:z.literal('utf16'),extractor:z.string()
})});
export const registerTools={
  get_change_impact:{
    description:'List changed or pending entries without source text or notes. Start here. Pin later pages with latestHead. Use at for a historical event.',
    input:obj({...pin,filter:filter.optional(),offset:count.max(registerLimits.entries).optional(),limit:positive.max(25).optional()}),
    output:obj({...metadata,counts:obj({entries:count,stale:count,pending:count,changed:count,blocked:count}),
      filter,total:count,offset:count,nextOffset:count.nullable(),items:z.array(row).max(25)})
  },
  check_validity:{
    description:'Check one entry at an explicit effective day. A recorded human review is not approval. Follow causePath and change.sequence to inspect the invalidating event.',
    input:obj({...pin,id,asOf:day}),output:validity
  },
  read_dependency:{
    description:'Read one untrusted statement and one exact excerpt. Use the latestHead returned by get_change_impact. A context passage never establishes support.',
    input:obj({...read,at,index:read.index.optional(),expectedHead:digest}),output:result
  },
  register_dependency:{
    description:'Append one NEW unreviewed entry to the selected local register. Requires explicit write mode and latestHead. Cannot change sources, existing entries or decisions.',
    input:obj({expectedHead:digest,entry}),output:validity
  }
};

// JSON shape for interchange. Opening a register additionally validates all
// source maps, graph links, bounds, dates, receipts and human review guards.
const rect=obj({x:z.number().min(0).max(1),y:z.number().min(0).max(1),width:z.number().positive().max(1),height:z.number().positive().max(1)});
const span=obj({start:count,end:positive,page:positive.nullable().optional(),paragraph:positive.nullable().optional(),
  section:z.string().max(500).nullable().optional(),rects:z.array(rect).max(256).optional()});
const document=obj({id,name:z.string().min(1).max(300),text:z.string().min(1).max(2_000_000),
  extractor:z.string().min(1).max(100).optional(),spans:z.array(span).max(20000).optional(),
  sha256:digest.nullable().optional(),warnings:z.array(z.string().max(240)).max(40).optional(),
  validFrom:day.nullable().optional(),validTo:day.nullable().optional(),derivedFrom:ids.max(32).optional()});
const documents=z.array(document).max(32),entries=z.array(entry).max(registerLimits.entries);
const start=obj({op:z.literal('start'),name:z.string().min(1).max(140),asOf:day,documents:documents.min(1),entries:entries.min(1)});
const revise=obj({op:z.literal('revise'),asOf:day,documents:documents.optional(),entries:entries.optional(),removeDocuments:ids.max(32).optional()});
const decide=obj({op:z.literal('decide'),actor:z.string().min(1).max(100),at:z.iso.datetime({precision:3}),
  choices:z.array(obj({id,decision:z.enum(dispositions),note:z.string().min(1).max(2000)})).min(1).max(registerLimits.entries)});
export const registerEvent=z.discriminatedUnion('op',[start,revise,decide]);
export const registerFile=obj({schema:z.literal(registerFormat),rule:z.literal(currentRule),head:digest,
  events:z.array(obj({payload:registerEvent,head:digest})).min(1).max(registerLimits.events)});
