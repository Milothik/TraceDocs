// Propagate invalidation, not truth. A change to a prerequisite never proves
// or disproves a downstream statement. A new review is always explicit.
import {canonical} from './receipt.js';
import {check} from './source.js';

const compactDoc=d=>d?[d.version,d.active,d.validFrom,d.validTo,d.derivedFrom,d.warnings]:null;
function sourceIds(item,side){
  return new Set([...item.watch,...item.citations.map(ref=>ref.split(':')[0]),
    ...side.evidence.map(q=>q.documentId),...side.context.map(q=>q.documentId)]);
}
function scope(documents){
  const indexed=new Map(documents.map(d=>[d.id,d]));
  const keys=new Map(documents.map(d=>[d.id,canonical(compactDoc(d))]));
  return {indexed,keys};
}

function obstacles(entry,hit,now,rows){
  const blockers=[];
  const side=hit.after;
  if(!side.coverage.complete||hit.category==='INCOMPLETE')blockers.push('INCOMPLETE');
  if(side.status!=='SUPPORTED'||!side.evidence.some(e=>e.relation==='SUPPORTS'))blockers.push('NO_FULL_SUPPORT');
  if(side.evidence.some(e=>e.relation!=='SUPPORTS'))blockers.push('ADVERSE_EVIDENCE');
  if(side.citations.some(c=>c.status!=='VALID'))blockers.push('INVALID_CITATION');
  if(side.evidenceCount!==side.evidence.length||side.contextCount!==side.context.length)blockers.push('TRUNCATED');
  if(entry.watch.some(id=>!now.indexed.get(id)?.active))blockers.push('INACTIVE_WATCH');
  if(entry.dependsOn.some(id=>rows.get(id).state!=='REVIEWED'))blockers.push('UPSTREAM_PENDING');
  return blockers;
}

function localChange(entry,hit,previous,then,now){
  if(!previous)return {reasons:['NEW'],documents:[]};
  const reasons=[];
  const old=previous.entries.get(entry.id);
  if(!old)reasons.push('NEW');
  else if(canonical(old)!==canonical(entry))reasons.push('ENTRY_CHANGED');
  const ids=new Set([...sourceIds(entry,hit.before),...sourceIds(entry,hit.after)]);
  // Include all observed ancestry, even if a parent has disappeared.
  for(const id of ids){
    for(const source of [then,now])for(const parent of source.indexed.get(id)?.derivedFrom??[])ids.add(parent);
  }
  const changed=[...ids].filter(id=>then.keys.get(id)!==now.keys.get(id)).sort();
  if(changed.length)reasons.push(hit.category==='UNCHANGED'?'EDITION_CHANGED':'SOURCE_CHANGED');
  if(hit.before.status!==hit.after.status||hit.before.evidenceCount!==hit.after.evidenceCount)reasons.push('EVIDENCE_CHANGED');
  return {reasons,documents:changed};
}

function stateOf(previous,entry,hit,rows,delta,seq,choice,payload,now){
  const old=previous?.rows.get(entry.id);
  const upstream=entry.dependsOn.filter(id=>rows.get(id).modified===seq);
  if(upstream.length)delta.reasons.push('UPSTREAM_CHANGED');
  const blockers=obstacles(entry,hit,now,rows);
  if(old?.state==='REVIEWED'&&blockers.length&&!delta.reasons.length)delta.reasons.push('ELIGIBILITY_CHANGED');
  const changed=delta.reasons.length>0;
  let state=!old?'NEW':changed?'RECHECK':old.state;
  let last=old?.last??null;
  if(choice){
    check(choice.decision!=='retain'||!blockers.length,'Cannot retain an unresolved dependency');
    state={retain:'REVIEWED',revise:'REVISE',escalate:'ESCALATED',pending:'PENDING'}[choice.decision];
    last={sequence:seq,decision:choice.decision,at:payload.at,actor:payload.actor,note:choice.note};
  }
  return {id:entry.id,kind:entry.kind,state,blockers,
    modified:changed||choice?seq:old.modified,
    change:changed?{sequence:seq,...delta,upstream,category:hit.category}:old.change,
    last,stale:!choice&&Boolean(last)&&(changed||old.stale),requiresReview:state!=='REVIEWED'};
}

export function deriveRows(previous,next,report,choices,payload,seq){
  const then=scope(report.before.documents),now=scope(report.after.documents);
  const ordered=[...next.entries.keys()];
  const rows=new Map();
  const hits=new Map(report.items.map((hit,i)=>[ordered[i],hit]));
  for(const id of next.order){
    const entry=next.entries.get(id),hit=hits.get(id),choice=choices?.get(id);
    const delta=choices?{reasons:[],documents:[]}:localChange(entry,hit,previous,then,now);
    rows.set(id,stateOf(previous,entry,hit,rows,delta,seq,choice,payload,now));
  }
  return {rows,hits};
}
