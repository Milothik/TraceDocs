// An export contains extracted text, never the original binary. Its receipt
// checks accidental changes. A digest alone cannot authenticate a reviewer.
import { canonical } from '../next/receipt.js';
import { check, sha256, stringField } from '../next/source.js';
import { impactLimits } from '../next/impact.js';
import { decisions } from '../next/queue.js';

const format='tracedocs.workspace.v1';
export const maxSessionBytes=32*1024*1024;
export { decisions };
export const freshNotes=()=>({decision:'pending',note:''});
export const emptyDraft=()=>({before:{text:''},after:{text:''},beforeDate:'',afterDate:'',statements:''});
export const draftFrom=({before,after,beforeDate,afterDate,claims})=>({
  before,after,beforeDate:beforeDate??'',afterDate:afterDate??'',statements:claims.join('\n')
});
export const linesOf=text=>text.split(/\r\n?|\n/u).map(s=>s.trim()).filter(Boolean);
export function inputFrom({before,after,beforeDate,afterDate,statements}){
  return {before,after,beforeDate:beforeDate||null,afterDate:afterDate||null,claims:linesOf(statements)};
}
export async function makeSession(input,reviewId,notes) {
  const bundle=structuredClone({schema:format,input,reviewId,notes});
  return {...bundle,checksum:await sha256(canonical(bundle))};
}
function exact(obj,keys){
  check(obj && Object.getPrototypeOf(obj)===Object.prototype &&
    Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k)), 'Invalid record');
}
export async function parseSession(text) {
  check(typeof text==='string' && text.length<=maxSessionBytes,'Workspace limit');
  const data=JSON.parse(text);
  exact(data,['schema','input','reviewId','notes','checksum']);
  const {schema,input,reviewId,notes,checksum}=data;
  check(schema===format && typeof reviewId==='string' && /^[a-f0-9]{64}$/.test(reviewId),'Unknown format');
  exact(input,['before','after','beforeDate','afterDate','claims']);
  check(Array.isArray(input.claims) && input.claims.length>=1 && input.claims.length<=impactLimits.claims &&
    input.claims.every(c=>typeof c==='string' && c===c.trim() && !/[\n\r]/.test(c)), 'Claim list');
  for(const snapshot of [input.before,input.after]){
    stringField(snapshot?.text,2_000_000,'source text');
    check(!Object.hasOwn(snapshot,'documents'),'Single document required');
  }
  check(Array.isArray(notes)&&notes.length===input.claims.length,'Annotation count');
  for(const entry of notes){
    exact(entry,['decision','note']);
    check(decisions.includes(entry.decision) && typeof entry.note==='string' && entry.note.length<=2000,'Annotation');
  }
  check(await sha256(canonical({schema,input,reviewId,notes}))===checksum,'Checksum mismatch');
  // Caller must still recompute the review and compare its ID before accepting notes.
  return {input,reviewId,notes};
}

// Associate additions and deletions only with the excerpts actually shown.
// A line with no displayed excerpt deserves a separate manual pass.
export function markEdits(rows,report){
  const linked={before:new Set(),after:new Set()};
  for(const item of report.items){
    for(const side of ['before','after']){
      const record=item[side];
      for(const quote of [...record.evidence,...record.context]) linked[side].add(quote.line);
    }
  }
  return rows.filter(r=>r.type!=='unchanged').map(r=>({...r,
    linked:linked[r.type==='removed'?'before':'after'].has(r.line)}));
}
