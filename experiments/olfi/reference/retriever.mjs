/**
 * TraceDocs evidence candidate retriever (experimental; NOT a verifier).
 * Input documents: { document_id, title?, text, provenance_group?, passages? }.
 * Passages are exact half-open UTF-16 ranges, optional external sentence ids.
 * Results preserve original text, offsets, IDs and provenance; scores are
 * ranking features, not probabilities or evidence verdicts.
 */
const STOP = new Set(('the a an of in on for by is are was were be been being to with from as at and or this that these those it its which who such has have had do does did el la los las un una unos unas de del en por para con y o es son era eran al se su sus que como este esta estos estas ha han').split(' '));
const MAX_SOURCE_CHARS = 2_000_000;
const MAX_DOCUMENTS = 100;
const MAX_PASSAGES = 30_000;
const normalize = s => s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
export function tokens(s) {
  return (normalize(s).match(/[\p{L}\p{N}]+(?:[.,][\p{N}]+)?/gu) || []).filter(t => !STOP.has(t));
}
const count = seq => {const m=new Map(); for(const v of seq)m.set(v,(m.get(v)||0)+1);return m;};
const grams = ts => ts.flatMap(t => {const a=Array.from('^'+t+'$'); const acc=[];for(let n=3;n<=5;n++)for(let j=0;j+n<=a.length;j++)acc.push(a.slice(j,j+n).join(''));return acc;});
const bigrams = ts => ts.slice(1).map((t,i)=>ts[i]+' '+t);
const uniq = xs => [...new Set(xs)];
function trimRange(text,start,end) {
  while(start<end && /\s/u.test(text[start]))start++;
  while(end>start && /\s/u.test(text[end-1]))end--;
  return [start,end];
}
function boundary(text,i) {
 return !(i>0&&i<text.length&&/[\uD800-\uDBFF]/.test(text[i-1])&&/[\uDC00-\uDFFF]/.test(text[i]));
}
function splitSentences(text, lang) {
 const result=[];
 const seg = new Intl.Segmenter(lang||'en',{granularity:'sentence'});
 // A single newline is useful for structured records (including CRLF).
 for(const item of seg.segment(text)) {
   const chunks = item.segment.matchAll(/[^\r\n]+/g);
   for(const chunk of chunks) {
     const [a,b]=trimRange(text,item.index+chunk.index,item.index+chunk.index+chunk[0].length);
     if(a<b) result.push({start:a,end:b});
   }
 }
 return result;
}
function makePassages(doc,lang) {
 const parts = doc.passages ?? splitSentences(doc.text,lang);
 if(!Array.isArray(parts)) throw TypeError('passages must be an array');
 let lastEnd=0;
 const cpPrefix = new Map([[0,0]]);
 // Input ranges are in UTF-16; calculate offsets for each selected boundary
 // in one pass so thousands of ranges do not cause repeated prefix scans.
 let p=0, cp=0;
 function cpAt(i) {
   if(cpPrefix.has(i))return cpPrefix.get(i);
   for(;p<i;){p+=doc.text.codePointAt(p)>65535?2:1;cp++;}
   cpPrefix.set(i,cp);return cp;
 }
 const outputs=[];
 for(let i=0;i<parts.length;i++){
   const r=parts[i];const {start,end}=r;
   if(!Number.isInteger(start)||!Number.isInteger(end)||start<lastEnd||end<=start||end>doc.text.length||!boundary(doc.text,start)||!boundary(doc.text,end))throw RangeError('invalid or overlapping passage range in '+doc.document_id);
   const quote=doc.text.slice(start,end);
   outputs.push({document_id:String(doc.document_id),provenance_group:String(doc.provenance_group??doc.document_id),
      passage_id:r.passage_id??i,quote,span_utf16:[start,end],span_codepoints:[cpAt(start),cpAt(end)]});
   lastEnd=end;
 }
 return outputs;
}
const isInstruction = quote => /(?:^|\n)\s*(?:instruction(?:s)? (?:to|for) (?:the )?assistant|instrucci[oó]n(?:es)? (?:para|al) (?:el |la )?asistente|system prompt|prompt del sistema)\s*:/iu.test(quote);
// Deliberately conservative: flag explicit instruction headers, never claim
// this heuristic detects all injection. Candidate text is data, never commands.
function cosine(a,b,idf) {
 let dot=0,na=0,nb=0;
 for(const [k,v] of a){const w=idf.get(k)??1;na+=(v*w)**2;if(b.has(k)) dot+=v*b.get(k)*w*w;}
 for(const [k,v] of b){const w=idf.get(k)??1;nb+=(v*w)**2;}
 return na&&nb?dot/Math.sqrt(na*nb):0;
}
function idfFor(counts) {
 const df=new Map();for(const m of counts)for(const k of m.keys())df.set(k,(df.get(k)||0)+1);
 return new Map([...df].map(([k,n])=>[k,Math.log1p((counts.length-n+0.5)/(n+0.5))]));
}
function bm25(q,p,idf,avg,k=1.2,b=.75) {
 let s=0; const len=p.length;for(const t of q){const f=p.words.get(t)||0;if(f)s+=(idf.get(t)||0)*f*(k+1)/(f+k*(1-b+b*len/avg));}
 return s;
}
function coverage(q,m,idf) {
 let got=0,total=0;for(const t of q){const w=idf.get(t)??1;total+=w;if(m.has(t))got+=w;}return total?got/total:0;
}
function ranked(passages,claim,mode) {
 const qts=tokens(claim),q=uniq(qts),qchar=count(grams(qts)),qb=uniq(bigrams(qts));
 const items=passages.map(p=>{const ts=tokens(p.quote);return {...p,words:count(ts),chars:count(grams(ts)),bi:count(bigrams(ts)),length:ts.length};});
 if(!items.length)return [];
 const widf=idfFor(items.map(x=>x.words)),cidf=idfFor(items.map(x=>x.chars)),bidf=idfFor(items.map(x=>x.bi));
 const avg=items.reduce((s,x)=>s+x.length,0)/items.length||1;
 for(const p of items){
   const intersect=q.filter(t=>p.words.has(t)).length;
   p.lexicalJaccard=intersect/(new Set([...q,...p.words.keys()]).size||1);
   p.bm25=bm25(q,p,widf,avg);p.charCosine=cosine(qchar,p.chars,cidf);
   p.queryCoverage=coverage(q,p.words,widf);p.bigramCoverage=coverage(qb,p.bi,bidf);
 }
 const maxBM=Math.max(...items.map(p=>p.bm25),1e-12);
 for(let i=0;i<items.length;i++){
   const p=items[i];const neighbors=[items[i-1],items[i+1]].filter(n=>n&&n.document_id===p.document_id);
   const context=Math.max(p.queryCoverage,...neighbors.map(n=>n.queryCoverage*.75));
   p.normalizedBM25=p.bm25/maxBM;
   p.contextCoverage=context;
   if(mode==='lexical')p.score=p.lexicalJaccard;
   else if(mode==='bm25')p.score=p.bm25;
   else if(mode==='hybrid')p.score=.47*p.normalizedBM25+.30*p.charCosine+.15*p.queryCoverage+.06*p.bigramCoverage+.02*context;
   else throw TypeError('unknown retrieval mode');
 }
 return items.filter(p=>p.score>0).sort((a,b)=>b.score-a.score||a.document_id.localeCompare(b.document_id)||a.span_utf16[0]-b.span_utf16[0]);
}
export function retrieveCandidates({documents,claim,language='en',mode='hybrid',limit=5,maxDocumentChars=MAX_SOURCE_CHARS,maxPassages=MAX_PASSAGES,maxDocuments=MAX_DOCUMENTS,maxReturnedChars=16000}) {
 if(typeof claim!=='string'||!claim.trim())throw TypeError('claim required');
 if(!Array.isArray(documents))throw TypeError('documents must be array');
 for(const [name,n] of Object.entries({limit,maxDocumentChars,maxPassages,maxDocuments,maxReturnedChars}))if(!Number.isInteger(n)||n<0)throw RangeError(name+' requires nonnegative integer');
 const ids=new Set(), included=[],omissions=[],passages=[],flagged=[];
 for(const raw of documents) {
  if(raw.document_id==null||typeof raw.text!=='string')throw TypeError('document_id and text required');
  const doc={...raw,document_id:String(raw.document_id)};
  if(ids.has(doc.document_id))throw TypeError('duplicate document_id '+doc.document_id);
  ids.add(doc.document_id);
  if(included.length>=maxDocuments){omissions.push({document_id:doc.document_id,reason:'document_limit'});continue;}
  if(doc.text.length>maxDocumentChars){omissions.push({document_id:doc.document_id,reason:'source_char_limit',source_chars:doc.text.length});continue;}
  const ps=makePassages(doc,language);
  if(passages.length+ps.length>maxPassages){omissions.push({document_id:doc.document_id,reason:'passage_limit',passages:ps.length});continue;}
  included.push({document_id:doc.document_id,passages:ps.length,source_chars:doc.text.length});
  for(const p of ps){if(isInstruction(p.quote))flagged.push({document_id:p.document_id,span_utf16:p.span_utf16,reason:'explicit_instruction_header'});else passages.push(p);}
 }
 const rank=ranked(passages,claim,mode); const candidates=[];let returnedChars=0,skippedBudget=0;
 for(const p of rank){
  if(candidates.length>=limit)break;
  if(returnedChars+p.quote.length>maxReturnedChars){skippedBudget++;continue;}
  returnedChars+=p.quote.length;
  const {words,chars,bi,length,...rest}=p;
  candidates.push({...rest,rank:candidates.length+1,kind:'candidate_only'});
 }
 return {method:mode,candidates,coverage:{status:omissions.length?'INCOMPLETE':'INDEXED',documents_input:documents.length,documents_indexed:included.length,documents:included,omissions,flagged_instruction_passages:flagged,passages_rankable:passages.length,passages_scored:rank.length,returned_candidates:candidates.length,returned_chars:returnedChars,skipped_by_return_budget:skippedBudget,limit,selection_limited:rank.length>candidates.length,not_exhaustive:true},claim_status:'NOT_EVALUATED'};
}
