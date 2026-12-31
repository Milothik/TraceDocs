import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {retrieveCandidates} from './retriever.mjs';
const arg=process.argv[2]||'dev';
if(!['train','dev'].includes(arg))throw Error('Use train or dev; hidden test labels unavailable');
const base=new URL('./data/data/',import.meta.url);
const file=name=>fs.readFileSync(new URL(name,base));
const lines=b=>b.toString().trimEnd().split('\n').map(l=>JSON.parse(l));
const corpusBytes=file('corpus.jsonl'), claimBytes=file('claims_'+arg+'.jsonl');
const hash=b=>createHash('sha256').update(b).digest('hex');
const corpus=new Map(lines(corpusBytes).map(a=>[String(a.doc_id),a]));
const claims=lines(claimBytes);
const methods=['lexical','bm25','hybrid'],kvals=[1,3,5,8];
const sums={}, rows=[];
for(const m of methods)for(const k of kvals)sums[m+':'+k]={total_evidence_units:0,recovered_evidence_units:0,evidence_claims:0,at_least_one_hit:0,complete_any_rationale:0,all_gold_units:0,candidate_count:0,annotated_candidate_count:0,no_evidence_claims:0,no_evidence_candidates:0,indexed_claims:0,incomplete_claims:0};
let duplicate_citations=0, missing_cited_docs=0,gold_outside_cited=0;
function normalizeDoc(a){
 let pos=0; const passages=[];
 for(const [i,sentence] of a.abstract.entries()){passages.push({start:pos,end:pos+sentence.length,passage_id:i});pos+=sentence.length+1;}
 return {document_id:String(a.doc_id),title:a.title,text:a.abstract.join('\n'),passages:passages.filter(r=>r.end>r.start)};
}
for(const c of claims){
 const cited=[...new Set(c.cited_doc_ids.map(String))]; if(cited.length!==c.cited_doc_ids.length)duplicate_citations++;
 const docids=cited.filter(x=>corpus.has(x));missing_cited_docs+=cited.length-docids.length;
 const docs=docids.map(x=>normalizeDoc(corpus.get(x)));
 const groups=[];const gold=new Set();
 for(const [doc,evs] of Object.entries(c.evidence)){
   if(!cited.includes(doc))gold_outside_cited++;
   for(const e of evs){const ks=e.sentences.map(i=>doc+':'+i);groups.push(ks);ks.forEach(x=>gold.add(x));if(ks.some(x=>!corpus.has(doc)||Number(x.split(':')[1])>=corpus.get(doc).abstract.length))throw Error('Bad gold index');}
 }
 const row={claim_id:c.id,cited_documents:docids.length,annotated_units:gold.size,annotated_groups:groups.length,methods:{}};
 for(const mode of methods){
  // ranker receives claim and documents only; no annotation object, gold id, or labels.
  const t=performance.now();
  const out=retrieveCandidates({documents:docs,claim:c.claim,mode,limit:8});
  const elapsed=performance.now()-t;
  const ranked=out.candidates.map(p=>({id:p.document_id+':'+p.passage_id,score:p.score,span_utf16:p.span_utf16}));
  for(const p of out.candidates){
    const original=docs.find(d=>d.document_id===p.document_id);
    if(original.text.slice(...p.span_utf16)!==p.quote)throw Error('source span mismatch');
  }
  row.methods[mode]={ranked,elapsed_ms:elapsed,coverage:out.coverage.status};
  for(const k of kvals){
   const s=sums[mode+':'+k]; const picked=new Set(ranked.slice(0,k).map(p=>p.id));
   const hits=[...gold].filter(x=>picked.has(x)).length;
   s.indexed_claims+=out.coverage.status==='INDEXED'?1:0;
   s.incomplete_claims+=out.coverage.status==='INCOMPLETE'?1:0;
   if(gold.size){
    s.total_evidence_units+=gold.size;s.recovered_evidence_units+=hits;s.evidence_claims++;
    s.at_least_one_hit+=hits>0?1:0;s.complete_any_rationale+=groups.some(g=>g.every(x=>picked.has(x)))?1:0;
    s.all_gold_units+=hits===gold.size?1:0;
    s.candidate_count+=picked.size;s.annotated_candidate_count+=hits;
   } else{s.no_evidence_claims++;s.no_evidence_candidates+=picked.size;}
 }
 }
 row.gold_ids=[...gold];rows.push(row);
}
const perc=(a,b)=>b?+(100*a/b).toFixed(2):null;
for(const s of Object.values(sums)){
 s.recall_pct=perc(s.recovered_evidence_units,s.total_evidence_units);
 s.any_hit_pct=perc(s.at_least_one_hit,s.evidence_claims);
 s.complete_rationale_pct=perc(s.complete_any_rationale,s.evidence_claims);
 s.all_gold_pct=perc(s.all_gold_units,s.evidence_claims);
 s.annotation_precision_pct=perc(s.annotated_candidate_count,s.candidate_count);
}
const report={schema:'tracedocs.retrieval-benchmark.v1',dataset:'SciFact official',split:arg,claim_count:claims.length,corpus_documents:corpus.size,
  corpus_sha256:hash(corpusBytes),claims_sha256:hash(claimBytes),source:'https://github.com/allenai/scifact',
  scope:'only unique cited documents per claim (no open-corpus retrieval); each candidate is one original abstract sentence',
  duplicate_citations,missing_cited_docs,gold_outside_cited,
  design:'fixed heuristic scoring, no labels supplied to ranker, no claim verification or semantic model, no Jev; annotation precision is not evidence correctness',
  methods:sums};
fs.writeFileSync(new URL('results-'+arg+'.json',import.meta.url),JSON.stringify(report,null,2));
fs.writeFileSync(new URL('case-results-'+arg+'.jsonl',import.meta.url),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
console.log(JSON.stringify({split:arg,count:claims.length,duplicate_citations,missing_cited_docs,gold_outside_cited},null,2));
console.table(Object.entries(sums).map(([m,s])=>({method:m,recall:s.recall_pct,any_hit:s.any_hit_pct,complete:s.complete_rationale_pct,precision:s.annotation_precision_pct})));
