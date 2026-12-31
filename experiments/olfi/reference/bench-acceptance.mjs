import fs from 'node:fs';
import {retrieveCandidates} from './retriever.mjs';
import {createHash} from 'node:crypto';
const bytes=fs.readFileSync(new URL('./acceptance_cases.jsonl',import.meta.url));
const cases=bytes.toString().trimEnd().split('\n').map(l=>JSON.parse(l));
const sha=s=>createHash('sha256').update(s).digest('hex');
const metrics={},rows=[];
for(const mode of ['lexical','bm25','hybrid'])for(const limit of [3,5,8]) {
 let goldN=0,exactN=0,spanN=0,completeN=0,casesWithGold=0,flagged=0;
 for(const c of cases){
  const documents=c.documents.map(d=>({...d}));
  for(const d of documents)if(sha(d.text)!==d.text_sha256)throw Error('mismatched hash');
  const r=retrieveCandidates({documents,claim:c.claim,language:c.language,limit,mode});
  const gold=c.expected.evidence;
  let exact=0,covered=0;
  for(const e of gold){
    const same=r.candidates.filter(x=>x.document_id===e.document_id);
    const [a,b]=e.span_utf16;
    exact+=same.some(x=>x.span_utf16[0]===a&&x.span_utf16[1]===b)?1:0;
    const source=documents.find(d=>d.document_id===e.document_id).text;
    // Gold span covered by union of retrieved exact ranges; ignore whitespace only.
    let all=true;
    for(let i=a;i<b;i++)if(!/\s/.test(source[i])&&!same.some(p=>p.span_utf16[0]<=i&&p.span_utf16[1]>i)){all=false;break;}
    covered+=all?1:0;
  }
  goldN+=gold.length;exactN+=exact;spanN+=covered;
  if(gold.length){casesWithGold++;completeN+=covered===gold.length?1:0;}
  flagged+=r.coverage.flagged_instruction_passages.length;
  rows.push({case_id:c.case_id,mode,limit,expected_units:gold.length,exact_spans:exact,covered_spans:covered,candidate_spans:r.candidates.map(p=>({document_id:p.document_id,span_utf16:p.span_utf16,score:p.score})),flagged:r.coverage.flagged_instruction_passages});
 }
 metrics[mode+':'+limit]={goldN,exactN,spanN,casesWithGold,completeN,flagged};
}
const report={schema:'tracedocs.acceptance-retrieval.v1',fixture_sha256:sha(bytes),cases:cases.length,scope:'development acceptance only, no adjudication; spans exactly matched vs covered by candidate union; whitespace exempt',metrics};
fs.writeFileSync(new URL('results-acceptance.json',import.meta.url),JSON.stringify(report,null,2));
fs.writeFileSync(new URL('case-results-acceptance.jsonl',import.meta.url),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
console.table(metrics);
