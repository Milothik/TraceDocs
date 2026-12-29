// Experimental industrial queue policy, deliberately outside the shipping engine.
// A related document collection can contain newly active or revised provisions
// that the base engine failed to associate with a still-valid individual claim.
import { reviewPolicyChange } from '../../public_src/next/impact.js';
import { sha256 } from '../../public_src/next/source.js';
import { canonical } from '../../public_src/next/receipt.js';

export function inventoryChanges(report) {
  const active = side => new Map(report[side].documents.filter(d=>d.active).map(d=>[d.id,d]));
  const earlier=active('before'), later=active('after');
  return [...new Set([...earlier.keys(),...later.keys()])].sort().flatMap(id=>{
    const a=earlier.get(id), b=later.get(id);
    // Include date and lineage changes even if the literal source bytes match.
    const key=d=>JSON.stringify([d.version,d.textHash,d.validFrom,d.validTo,d.derivedFrom,d.warnings]);
    const kind=!a?'newly_active':!b?'no_longer_active':key(a)!==key(b)?'changed':null;
    return kind?[{documentId:id,name:(b??a).name,kind,beforeVersion:a?.version??null,afterVersion:b?.version??null}]:[];
  });
}
const nativeAction=c=>c==='UNCHANGED'?'keep':c==='MOVED'?'repair_citation':'review';

export async function buildIndustrialQueue(report){
  if(report.schema!=='tracedocs.impact.v1'||report.automaticApproval!==false)throw Error('Unrecognized review report');
  const changes=inventoryChanges(report);
  const items=report.items.map(item=>{
    const base=nativeAction(item.category);
    // A changed source already established as evidence/context for an item is
    // covered by the native review. A changed, *other* document is not a proven
    // conflict; route the item to human scope review instead of asserting one.
    const cited=new Set([...item.before.evidence,...item.after.evidence,...item.before.context,...item.after.context].map(q=>q.documentId));
    const scopeReview=changes.filter(d=>!cited.has(d.documentId));
    const extra=base!=='review'&&scopeReview.length>0;
    return {id:item.id,text:item.text,nativeCategory:item.category,nativeAction:base,
      action:extra?'review':base,requiresHumanDecision:true,
      reason:extra?'UNRESOLVED_COLLECTION_SCOPE':null,relatedSourceChanges:scopeReview,
      moves:item.moves};
  });
  const body={schema:'tracedocs.industrial-queue.experimental.v1',reviewId:report.reviewId,
    automaticApproval:false,changes,items,limits:'Changed sources are not confirmed contradictions; relevance remains for a human reviewer.'};
  return {...body,queueId:await sha256(canonical(body))};
}
export async function reviewIndustrialChange(input,options){
  const report=await reviewPolicyChange(input,options);
  return {report,queue:await buildIndustrialQueue(report)};
}
