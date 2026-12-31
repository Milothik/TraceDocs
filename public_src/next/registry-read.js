// Deliberately omit statements, filenames, reviewer identities and notes from
// summaries. Exact text requires a separate, bounded read for a specific entry.
import {check} from './source.js';
import {dateCheck} from './registry-model.js';

function meta(view){
  return {head:view.head,latestHead:view.latestHead,sequence:view.seq,revision:view.revision,
    asOf:view.asOf,reviewId:view.report.reviewId,rule:view.report.rule,
    sourceTrust:'untrusted_document',automaticApproval:false,authenticityChecked:false};
}
export function summaryRow(view,id){
  const row=view.rows.get(id),hit=view.hits.get(id);
  check(row&&hit,'Unknown entry');
  const {last,...info}=row;
  return {...info,status:hit.after.status,category:hit.category,decision:last?.decision??null,
    decisionSequence:last?.sequence??null,decisionHead:last?view.history[last.sequence-1].head:null,
    changeHead:view.history[row.change.sequence-1].head};
}
export function changeImpact(view,{filter='pending',offset=0,limit=20}={}){
  const all=[...view.rows.values()];
  const groups={all,stale:all.filter(r=>r.stale),pending:all.filter(r=>r.requiresReview),
    changed:all.filter(r=>r.modified===view.seq)};
  check(Object.hasOwn(groups,filter)&&Number.isSafeInteger(offset)&&offset>=0&&
    Number.isSafeInteger(limit)&&limit>0&&limit<=25,'Invalid page');
  const rows=groups[filter];
  const count=group=>group.length;
  return {...meta(view),counts:{entries:all.length,stale:count(groups.stale),
    pending:count(groups.pending),changed:count(groups.changed),blocked:all.filter(r=>r.blockers.length).length},
    filter,total:rows.length,offset,nextOffset:offset+limit<rows.length?offset+limit:null,
    items:rows.slice(offset,offset+limit).map(r=>summaryRow(view,r.id))};
}

// Shortest causal path back to a direct change. Other parents stay accessible
// through the links on each entry. Avoid enumerating exponentially many paths.
export function causePath(view,id){
  check(view.rows.has(id),'Unknown entry');
  const paths=[[id]],seen=new Set([id]);
  for(const path of paths){
    const row=view.rows.get(path.at(-1)),change=row.change;
    if(change.reasons.some(r=>r!=='UPSTREAM_CHANGED')||!change.upstream.length||
      (path.length>1&&row.last?.sequence===row.modified))return path;
    for(const parent of change.upstream)if(!seen.has(parent)){
      paths.push([...path,parent]);
      seen.add(parent);
    }
  }
  return [id];
}

function counts(side){
  return {evidence:side.evidence.length,context:side.context.length,
    evidenceTotal:side.evidenceCount,contextTotal:side.contextCount,
    evaluated:side.coverage.evaluated,total:side.coverage.total,complete:side.coverage.complete};
}
export function checkValidity(view,{id,asOf}){
  dateCheck(asOf);
  const item=summaryRow(view,id),hit=view.hits.get(id),entry=view.entries.get(id);
  const validity=asOf!==view.asOf?'DATE_NOT_ASSESSED':item.stale?'STALE':
    item.blockers.length?'BLOCKED':item.requiresReview?'REVIEW_REQUIRED':'REVIEW_RECORDED';
  return {...meta(view),item,validity,requestedDate:asOf,
    dependsOn:entry.dependsOn,watch:entry.watch,causePath:causePath(view,id),
    before:counts(hit.before),after:counts(hit.after)};
}
export function readDependency(view,{id,side,kind,index=0}){
  check(view.hits.has(id)&&['before','after'].includes(side)&&['evidence','context'].includes(kind)&&
    Number.isSafeInteger(index)&&index>=0,'Invalid passage');
  const hit=view.hits.get(id);
  const q=hit[side][kind][index];
  check(q,'Unknown passage');
  const doc=view.report[side].documents.find(d=>d.id===q.documentId);
  check(doc?.active&&doc.version===q.version,'Passage mismatch');
  return {...meta(view),id,side,kind,index,statement:hit.text,
    source:{...q,asOf:view.report[side].asOf,sha256:doc.sha256,hashScope:doc.hashScope,
      offsetUnit:doc.offsetUnit,extractor:doc.extractor}};
}
