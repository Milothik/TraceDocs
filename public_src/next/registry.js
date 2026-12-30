// File format shared by the browser, CLI and an explicitly configured local
// stdio server. No disk, clock, network or authentication assumptions here.
import {canonical} from './receipt.js';
import {check,inspectCollection,sha256} from './source.js';
import {currentRule,reviewPolicyChange} from './impact.js';
import {fields,revision,decisionsFor,registerLimits} from './registry-model.js';
import {deriveRows} from './registry-state.js';
export {registerLimits,entryKinds,dispositions} from './registry-model.js';

export const registerFormat='tracedocs.register.v1';
const digest=/^[a-f0-9]{64}$/u;
const encoder=new TextEncoder();
const size=value=>encoder.encode(canonical(value)).byteLength;
const headCheck=h=>check(typeof h==='string'&&digest.test(h),'Invalid register receipt');

function validate(journal){
  fields(journal,['schema','rule','events','head']);
  check(journal.schema===registerFormat&&journal.rule===currentRule,'Unknown register version');
  headCheck(journal.head);
  check(Array.isArray(journal.events)&&journal.events.length>0&&journal.events.length<=registerLimits.events,
    'Invalid register length');
  for(const event of journal.events){
    fields(event,['payload','head']);
    headCheck(event.head);
  }
  check(size(journal)<=registerLimits.bytes,'Register file limit');
}
export function parseRegister(text){
  check(typeof text==='string'&&text.length<=registerLimits.bytes&&encoder.encode(text).byteLength<=registerLimits.bytes,
    'Register file limit');
  const data=JSON.parse(text);
  validate(data);
  return data;
}

async function compare(previous,next,work,signal){
  check(++work.revisions<=registerLimits.revisions,'Revision limit');
  const baseline=previous??next;
  const before={documents:[...baseline.documents.values()]};
  const after={documents:[...next.documents.values()]};
  const claims=[...next.entries.values()].map(({statement:text,citations})=>({text,citations}));
  // Limit cumulative replay work before evaluating this event. A small input
  // patch can otherwise repeatedly trigger a large full-snapshot comparison.
  for(const [side,asOf] of [[before,baseline.asOf],[after,next.asOf]]){
    signal?.throwIfAborted();
    work.characters+=side.documents.reduce((n,d)=>n+d.text.length,0);
    check(work.characters<=registerLimits.characters,'Register text replay limit');
    const count=(await inspectCollection(side.documents,{asOf})).fragments.filter(f=>f.active).length;
    work.pairs+=claims.length*count;
    check(work.pairs<=registerLimits.work,'Register evaluation limit');
  }
  return reviewPolicyChange({before,after,claims,beforeDate:baseline.asOf,afterDate:next.asOf},{signal});
}
async function reduce(previous,payload,seq,work,signal){
  const deciding=payload?.op==='decide';
  const choices=deciding?decisionsFor(previous,payload):null;
  const model=deciding?previous:revision(previous,payload);
  const report=deciding?previous.report:await compare(previous,model,work,signal);
  const {rows,hits}=deriveRows(previous,model,report,choices,payload,seq);
  const result={reviewId:report.reviewId,rows:[...rows.values()].map(({last,...row})=>({
    ...row,decisionAt:last?.sequence??null
  }))};
  const head=await sha256(canonical({schema:registerFormat,rule:currentRule,seq,
    previous:previous?.head??null,payload,result}));
  return {name:model.name,asOf:model.asOf,entries:model.entries,documents:model.documents,order:model.order,
    beforeDocuments:deciding?previous.beforeDocuments:previous?.documents??model.documents,
    rows,hits,report,head,seq,revision:deciding?previous.revision:seq};
}

async function reconstruct(input,append,options){
  const {signal,onProgress,at}=options;
  signal?.throwIfAborted();
  const creating=input===null&&append!==undefined;
  if(!creating)validate(input);
  const journal=creating?{schema:registerFormat,rule:currentRule,head:null,events:[]}:structuredClone(input);
  const n=journal.events.length;
  if(append!==undefined){
    check(at===undefined,'Cannot append to a historical view');
    check(options.expectedHead===journal.head,'Register head changed');
    check(n<registerLimits.events&&size(append)<=registerLimits.bytes,'Register event limit');
    journal.events.push({payload:structuredClone(append),head:'0'.repeat(64)});
  }
  const total=journal.events.length;
  check(at===undefined||(Number.isInteger(at)&&at>=1&&at<=total),'Unknown event');
  const work={pairs:0,characters:0,revisions:0};
  const history=[];
  let state=null,selected;
  for(const [i,event] of journal.events.entries()){
    signal?.throwIfAborted();
    state=await reduce(state,event.payload,i+1,work,signal);
    if(i<n){
      check(event.head===state.head,'Register event mismatch');
      if(i+1===n)check(journal.head===state.head,'Register head mismatch');
    }else{
      event.head=journal.head=state.head;
      validate(journal);
    }
    const affected=[...state.rows.values()].filter(r=>r.modified===state.seq).map(r=>r.id);
    history.push({sequence:state.seq,head:state.head,asOf:state.asOf,op:event.payload.op,
      reviewId:state.report.reviewId,affected});
    if(i+1===at)selected=state;
    onProgress?.({completed:i+1,total});
  }
  signal?.throwIfAborted();
  const view=selected??state;
  return {journal,view:{...view,latestHead:state.head,history,work,automaticApproval:false,authenticityChecked:false}};
}

export function startRegister(payload,options={}){
  return reconstruct(null,payload,{...options,expectedHead:null});
}
export function openRegister(journal,options={}){
  return reconstruct(journal,undefined,options);
}
export function appendRegister(journal,payload,options={}){
  check(journal&&payload&&options.expectedHead,'An expected head is required');
  return reconstruct(journal,payload,options);
}
