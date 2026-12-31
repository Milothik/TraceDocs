// Pass review outcomes between tools without passing the source text.
// IDs are ordinal within the exact reviewId. This is a digest, not a signature.
import { canonical } from './receipt.js';
import { check,sha256 } from './source.js';
import { reviewForId,categories,impactLimits } from './impact.js';

export const decisions=Object.freeze(['pending','revise','retain','escalate']);

export async function makeQueue(report,entries){
  check(report?.schema==='tracedocs.impact.v1' && typeof report.reviewId==='string' &&
    /^[a-f0-9]{64}$/.test(report.reviewId) && report.automaticApproval===false,'Invalid impact report');
  check(Array.isArray(entries) && entries.length===report.items.length && entries.length>=1 &&
    entries.length<=impactLimits.claims,'Invalid review count');
  const rows=report.items.map(({id,category},i)=>{
    const decision=entries[i]?.decision;
    check(id==='r'+(i+1) && categories.includes(category) && decisions.includes(decision),'Invalid queue entry');
    return {id,category,decision};
  });
  const result={schema:'tracedocs.review-queue.v1',reviewId:report.reviewId,automaticApproval:false,rows};
  return {...result,checksum:await sha256(canonical(result))};
}
// For an already computed, trusted in-memory report only. External files
// never supply this report. For an independent replay use checkQueue below.
export async function matchQueue(report,queue){
  const expected=await makeQueue(report,queue?.rows);
  check(canonical(expected)===canonical(queue),'Queue mismatch');
  return expected;
}
export async function checkQueue(input,queue){
  const report=await reviewForId(input,queue?.reviewId).catch(error=>{
    if(error.message==='Review mismatch')throw new TypeError('Queue mismatch');
    throw error;
  });
  const expected=await matchQueue(report,queue);
  return {status:'MATCH',reviewId:report.reviewId,checksum:expected.checksum,automaticApproval:false,
    authenticityChecked:false,decisions:Object.fromEntries(decisions.map(d=>[d,expected.rows.filter(r=>r.decision===d).length]))};
}
