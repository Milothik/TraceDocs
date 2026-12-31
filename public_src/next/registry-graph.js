// A bounded, text-free projection. A source location is a pointer to a
// journal event and a version, not a quotation or a permission to act.
import {summaryRow} from './registry-read.js';

export function dependencyPath(view,id){
  const before=new Map(),after=new Map();
  const heavier=(x,y)=>x.length>=y.length?x:y;
  for(const key of view.order){
    const parents=view.entries.get(key).dependsOn;
    before.set(key,[...parents.reduce((best,p)=>heavier(best,before.get(p)),[]),key]);
  }
  for(const key of view.order.toReversed()){
    const down=[key,...(after.get(key)??[])];
    for(const parent of view.entries.get(key).dependsOn)after.set(parent,heavier(after.get(parent)??[],down));
  }
  return [...before.get(id),...(after.get(id)??[])];
}

export function registerGraph(view){
  const nodes=new Map(),edges=new Map();
  const add=(id,type,props={})=>{
    if(!nodes.has(id))nodes.set(id,{id,type,...props});
    return id;
  };
  const relate=(from,to,relation,origin,detail={})=>{
    const id=[from,relation,to,detail.side,detail.kind,detail.index,detail.reference].join('|');
    if(!edges.has(id))edges.set(id,{id,from,to,relation,origin,...detail});
  };
  const version=d=>'version:'+d.id+':'+d.version;
  const entry=id=>'entry:'+id;
  for(const side of ['before','after']){
    for(const doc of view.report[side].documents){
      const source=add('document:'+doc.id,'Document');
      const node=add(version(doc),'DocumentVersion',{version:doc.version,sha256:doc.sha256,
        hashScope:doc.hashScope,extractor:doc.extractor,textHash:doc.textHash,validFrom:doc.validFrom,validTo:doc.validTo});
      relate(node,source,'VERSION_OF','extracted',{side,asOf:view.report[side].asOf,active:doc.active});
      for(const parent of doc.derivedFrom)relate(node,add('document:'+parent,'Document'),'DERIVED_FROM','declared',{side});
      if(side==='after'){
        const old=view.report.before.documents.find(x=>x.id===doc.id);
        if(old&&old.version!==doc.version)relate(node,version(old),'REPLACES_SNAPSHOT','declared');
      }
    }
  }
  for(const [id,item] of view.entries){
    const row=summaryRow(view,id),hit=view.hits.get(id);
    const key=add(entry(id),'Entry',{kind:item.kind,state:row.state,stale:row.stale,status:row.status,
      requiresReview:row.requiresReview,coverage:hit.after.coverage});
    for(const parent of item.dependsOn)relate(key,entry(parent),'DEPENDS_ON','declared');
    for(const watch of item.watch)relate(key,add('document:'+watch,'Document'),'WATCHES','declared');
    if(row.decisionHead){
      const record=add('decision:'+row.decisionHead+':'+id,'Decision',{sequence:row.decisionSequence,decision:row.decision});
      relate(record,key,'RECORDED_FOR','declared',{stale:row.stale});
    }
    for(const side of ['before','after']){
      const record=hit[side];
      for(const citation of record.citations){
        const source=add('document:'+citation.reference.split(':')[0],'Document');
        relate(key,source,'CITES','declared',{side,reference:citation.reference,status:citation.status});
      }
      for(const kind of ['evidence','context']){
        record[kind].forEach((q,index)=>{
          const location=add('fragment:'+q.documentId+':'+q.version+':'+q.start+':'+q.end,'Fragment',{
            documentId:q.documentId,fragmentId:q.fragmentId,version:q.version,start:q.start,end:q.end,
            offsetUnit:'utf16',line:q.line,page:q.page
          });
          relate(location,version({id:q.documentId,version:q.version}),'EXTRACTED_FROM','extracted',{side});
          relate(location,key,q.relation??'REQUIRES_CONTEXT','rule',{side,kind,index,method:q.method});
        });
      }
    }
  }
  return {schema:'tracedocs.register-graph.v1',head:view.head,sequence:view.seq,asOf:view.asOf,
    rule:view.report.rule,reviewId:view.report.reviewId,automaticApproval:false,authenticityChecked:false,
    truncated:view.report.items.some(row=>[row.before,row.after].some(side=>
      side.evidenceCount>side.evidence.length||side.contextCount>side.context.length)),
    nodes:[...nodes.values()],edges:[...edges.values()]};
}
