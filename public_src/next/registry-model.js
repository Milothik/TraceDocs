// Trusted code validates all user and document data. Entries are declarations,
// never commands. Derived context cannot add support.
import {check,stringField,limits} from './source.js';
import {parseClaims} from './claims.js';
import {impactLimits} from './impact.js';

export const registerLimits=Object.freeze({
  events:128,revisions:24,entries:impactLimits.claims,parents:16,watches:16,citations:16,
  bytes:16*1024*1024,work:120000,characters:16000000
});
export const entryKinds=Object.freeze(['instruction','requirement','checklist','training','decision','answer']);
export const dispositions=Object.freeze(['retain','revise','escalate','pending']);
const identifier=/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u;
const reference=/^[A-Za-z0-9_-]{1,64}:[1-9]\d{0,4}$/u;
const day=/^\d{4}-\d\d-\d\d$/u;
export function dateCheck(value){
  check(typeof value==='string'&&day.test(value)&&Number.isFinite(Date.parse(value))&&
    new Date(value).toISOString().slice(0,10)===value,'Invalid effective day');
}

export function fields(value,required,optional=[]){
  check(value&&typeof value==='object'&&!Array.isArray(value)&&
    (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)&&
    required.every(k=>Object.hasOwn(value,k))&&
    Object.keys(value).every(k=>required.includes(k)||optional.includes(k)),'Unexpected register fields');
}

function list(values,max,required=false){
  check(Array.isArray(values)&&values.length<=max&&(!required||values.length>0),'Invalid register list');
  return values;
}
function distinct(values,max,pattern){
  list(values,max);
  check(new Set(values).size===values.length&&values.every(x=>typeof x==='string'&&pattern.test(x)),'Invalid link');
  return values;
}
function entriesById(values,max,required){
  const indexed=new Map();
  for(const entry of list(values,max,required)){
    check(typeof entry?.id==='string'&&identifier.test(entry.id)&&!indexed.has(entry.id),'Invalid or duplicate ID');
    indexed.set(entry.id,entry);
  }
  return indexed;
}

function record(item){
  fields(item,['id','kind','statement'],['citations','watch','dependsOn']);
  check(entryKinds.includes(item.kind),'Unknown entry kind');
  const {id,kind,statement,citations=[],watch=[],dependsOn=[]}=item;
  const [parsed]=parseClaims({claims:[{text:statement,citations}]});
  check(parsed.verifiable,'A verifiable statement is required');
  distinct(citations,registerLimits.citations,reference);
  distinct(parsed.citations,registerLimits.citations,reference);
  distinct(watch,registerLimits.watches,identifier);
  distinct(dependsOn,registerLimits.parents,identifier);
  return {id,kind,statement,citations:parsed.citations,watch,dependsOn};
}

function order(items){
  const done=new Set(),pending=new Set(),sorted=[];
  function walk(id){
    if(done.has(id))return;
    const entry=items.get(id);
    check(entry&&!pending.has(id),'Unknown or circular dependency');
    pending.add(id);
    for(const parent of entry.dependsOn)walk(parent);
    pending.delete(id);
    done.add(id);
    sorted.push(id);
  }
  for(const id of items.keys())walk(id);
  return sorted;
}

function documentsById(documents,first){
  const result=entriesById(documents,limits.documents,first);
  for(const doc of result.values()){
    fields(doc,['id','name','text'],['extractor','spans','sha256','validFrom','validTo','warnings','derivedFrom']);
    stringField(doc.text,limits.characters,'source text');
    for(const s of list(doc.spans===undefined?[]:doc.spans,limits.fragments)){
      fields(s,['start','end'],['page','paragraph','section','rects']);
      for(const r of list(s.rects===undefined?[]:s.rects,256))fields(r,['x','y','width','height']);
    }
  }
  return result;
}

export function revision(previous,payload){
  const first=!previous;
  if(first){
    fields(payload,['op','name','asOf','documents','entries']);
    check(payload.op==='start','Register must start with a baseline');
    stringField(payload.name,140,'register name');
  }else{
    fields(payload,['op','asOf'],['documents','entries','removeDocuments']);
    check(payload.op==='revise','Expected a revision');
  }
  dateCheck(payload.asOf);
  check(first||payload.asOf>=previous.asOf,'Reversed effective day');
  const documents=new Map(previous?.documents),entries=new Map(previous?.entries);
  const patches=documentsById(payload.documents===undefined?[]:payload.documents,first);
  const updates=entriesById(payload.entries===undefined?[]:payload.entries,registerLimits.entries,first);
  const removed=distinct(payload.removeDocuments===undefined?[]:payload.removeDocuments,limits.documents,identifier);
  check(first||patches.size||updates.size||removed.length||payload.asOf!==previous.asOf,'Empty revision');
  for(const id of removed)check(!patches.has(id)&&documents.delete(id),'Invalid removal');
  for(const [id,d] of patches)documents.set(id,d);
  for(const [id,e] of updates){
    const row=record(e);
    check(row.watch.every(id=>documents.has(id)),'Unknown watch');
    entries.set(id,row);
  }
  check(documents.size&&documents.size<=limits.documents&&entries.size<=registerLimits.entries,'Register too large');
  return {name:first?payload.name:previous.name,asOf:payload.asOf,documents,entries,order:order(entries)};
}

export function decisionsFor(previous,payload){
  fields(payload,['op','actor','at','choices']);
  check(previous&&payload.op==='decide','Expected a decision');
  stringField(payload.actor,100,'actor');
  check(typeof payload.at==='string'&&payload.at.length===24&&Number.isFinite(Date.parse(payload.at))&&
    new Date(payload.at).toISOString()===payload.at,'Invalid decision timestamp');
  const choices=entriesById(payload.choices,registerLimits.entries,true);
  for(const choice of choices.values()){
    fields(choice,['id','decision','note']);
    check(previous.entries.has(choice.id)&&dispositions.includes(choice.decision),'Invalid decision');
    stringField(choice.note,2000,'decision reason');
  }
  return choices;
}
