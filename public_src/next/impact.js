// Compare the same statements against two independent snapshots. Findings are
// review priorities, never permission to send a message or rewrite a source.
import { verifyAnswer, createEvaluationCache, compareDocuments } from './index.js';
import { check, inspectCollection, limits, normalize, sha256, stringField } from './source.js';
import { canonical } from './receipt.js';
import { parseClaims } from './claims.js';
import { extendScope } from './scope.js';
import { POLICY } from './decision.js';

export const impactLimits = Object.freeze({ claims:100, pairsPerVersion:20000, quotesPerSide:6, contextPerSide:4 });
export const categories = Object.freeze(['INCOMPLETE','CONFLICT','SCOPE','CONTEXT','LOST','MOVED',
  'CITATION','CHANGED','UNVERIFIED','UNCHANGED']);
const schema = 'tracedocs.impact.v1';
export const previousRule='context-review/3';
export const transferRule='context-review/4';
export const currentRule='context-review/5';
const precedence = /\b(?:takes? precedence|overrides?|supersedes?|prev[aá]lece[n]?|tiene[n]? prioridad|deja[n]? sin efecto)\b/iu;
const suspension = /\b(?:suspended|suspension|discontinued|closed (?:indefinitely|permanently)|permanently closed|no longer|prohibited|suspendid[oa]s?|suspensi[oó]n|cerrad[oa]s? (?:definitivamente|permanentemente)|ya no|prohibid[oa]s?)\b/iu;
const footnote = /^(?:[*†‡]+|\[\d{1,3}\]|(?:note|nota)\s*\d*[:.])/iu;
const cues = /\b(?:except(?:ion|ions|o)?|exclu(?:de[ds]?|sions?|id[oa]s?|ye[n]?|ir)|unless|ineligible|not (?:available|eligible|covered|applicable|included)|does not apply|only (?:for|if|when|to)|subject to|provided that|excepci[oó]n(?:es)?|salvo|a menos que|no (?:se aplica|aplica|incluye|cubre|disponible)|s[oó]lo (?:para|si)|sujet[oa]s? a|siempre que)\b/iu;
const ignored = new Set(('this that their these those with when which from they will only also under your each shall have must after '+
  'para este esta estos estas desde cada como tiene todas todos cuando durante pueden puede solo mismo misma sobre entre '+
  'hace hasta dias days de las los and the policy politica servicio service except excepted excepts excepto '+
  'excludes excluded exclusion exception excepcion unless excluido excluida salvo').split(' '));

// Topic overlap is used only after both full audits, to flag possible context.
// It cannot select evidence, strengthen support or reduce coverage.
function terms(text) {
  const tokens = normalize(text).normalize('NFD').replace(/\p{M}/gu,'').match(/\p{L}{4,}/gu) ?? [];
  return new Set(tokens.filter(t => !ignored.has(t)).map(t => t.length > 5 ? t.replace(/s$/u,'') : t));
}
function cueIndex(fragments, claims) {
  const topics = claims.map(c => terms(c.text));
  const locations = claims.map(c => {
    const excerpts = new Map(), lines = new Set(), sections = new Set();
    for (const e of c.evidence) {
      if (!excerpts.has(e.fragmentId)) excerpts.set(e.fragmentId, []);
      excerpts.get(e.fragmentId).push(e.quote);
      lines.add(JSON.stringify([e.documentId,e.page,e.section,e.line]));
      sections.add(JSON.stringify([e.documentId,e.section]));
    }
    return {excerpts,lines,sections};
  });
  const signals = claims.map(()=>[]);
  for (const f of fragments) {
    if (!f.active) continue;
    const order=precedence.test(f.text);
    if (!order && !cues.test(f.text) && !suspension.test(f.text)) continue;
    const words = [...terms(f.text)];
    const note = footnote.test(f.text);
    const section = JSON.stringify([f.documentId,f.section]);
    const adjacent = [f.line-1,f.line,f.line+1].map(n=>JSON.stringify([f.documentId,f.page,f.section,n]));
    for (const [i,location] of locations.entries()) {
      if (location.excerpts.get(f.id)?.includes(f.text.trim())) continue;
      const matches = words.some(w => topics[i].has(w));
      // Another claim in the batch must never suppress a nearby exception.
      const nearby = adjacent.some(key=>location.lines.has(key));
      const method=order?'precedence_cue':matches?'topic_cue':nearby?'adjacent_cue':
        note && location.sections.has(section)?'footnote_cue':null;
      if (method) signals[i].push({
        method,relation:null,fragmentId:f.id,documentId:f.documentId,
        quote:f.text,line:f.line,page:f.page,section:f.section,paragraph:f.paragraph,
        start:f.start,end:f.end,version:f.version
      });
    }
  }
  return signals;
}

function sourcesOf(value, fallback) {
  check(value && typeof value==='object' && !Array.isArray(value),'Invalid snapshot');
  if ('documents' in value) {
    check(Object.keys(value).length===1 && Array.isArray(value.documents) &&
      value.documents.length<=limits.documents, 'Invalid collection');
    return value.documents.map(doc => {
      check(doc && typeof doc==='object' && Object.keys(doc).every(key=>['id','name','text','extractor',
        'spans','sha256','warnings','validFrom','validTo','derivedFrom'].includes(key)),'Unexpected document field');
      return doc;
    });
  }
  check(Object.keys(value).every(key=>['id','name','text','extractor','spans','sha256','warnings'].includes(key))
    && (value.id===undefined || value.id==='policy'), 'Unexpected snapshot field');
  return [{name:fallback,...value,id:'policy'}];
}
function claimOf(value) {
  const raw=typeof value==='string'?{text:value}:value;
  check(raw && Object.keys(raw).every(k=>['text','citations','kind'].includes(k)),'Invalid statement');
  const {text,citations=[],kind}=raw;
  check(Array.isArray(citations) && citations.length<=32 && citations.every(x=>typeof x==='string'), 'Invalid references');
  const item={text:stringField(text,limits.claimLength,'statement'),citations};
  if (kind!==undefined) item.kind=kind;
  return item;
}

function summary(collection, asOf) {
  const documents=collection.documents.map(({id,name,version,sha256,textHash,hashScope,offsetUnit,extractor,
    validFrom,validTo,derivedFrom,active,extractionWarnings,fragmentCount,text})=>({
    id,name,version,sha256,textHash,hashScope,offsetUnit,extractor,validFrom,validTo,derivedFrom,active,
    warnings:extractionWarnings,fragments:fragmentCount,characters:text.length
  }));
  return {...(documents.length===1?documents[0]:{}),documents,asOf,warnings:collection.warnings,
    fragments:collection.fragments.filter(f=>f.active).length,
    characters:documents.reduce((n,d)=>n+(d.active?d.characters:0),0),coverage:{evaluated:0,total:0,complete:true},
    calls:0,reused:0,audits:[]};
}

function project(claim, context) {
  const order=['CONTRADICTS','PARTIALLY_SUPPORTS','QUALIFIES','SUPPORTS'];
  const sorted=claim.evidence.toSorted((a,b)=>order.indexOf(a.relation)-order.indexOf(b.relation));
  return {status:claim.status,coverage:claim.coverage,reasons:claim.reasons,
    citations:claim.citationChecks.map(({reference,status})=>({reference,status})),
    evidenceCount:sorted.length,evidence:sorted.slice(0,impactLimits.quotesPerSide).map(e=>({
      relation:e.relation,method:e.method,fragmentId:e.fragmentId,documentId:e.documentId,quote:e.quote,line:e.line,
      page:e.page,section:e.section,paragraph:e.paragraph,start:e.start,end:e.end,version:e.version
    })),contextCount:context.length,context:context.slice(0,impactLimits.contextPerSide)};
}

function remap(previous, current, snapshots) {
  const moves=[];
  for(const check of previous.citationChecks) {
    if(check.status!=='VALID') continue;
    const old=previous.evidence.filter(e=>e.fragmentId===check.reference && e.relation==='SUPPORTS');
    if(old.length!==1) continue;
    const {quote,documentId}=old[0];
    const targets=current.evidence.filter(e=>e.relation==='SUPPORTS' && e.quote===quote);
    if(targets.length!==1 || targets[0].fragmentId===check.reference || targets[0].documentId!==documentId) continue;
    const [oldText,newText]=snapshots.map(s=>s.documents.find(d=>d.active && d.id===documentId).text);
    // Refuse to choose an occurrence when the same literal appears more than once.
    if(oldText.indexOf(quote)!==oldText.lastIndexOf(quote) || newText.indexOf(quote)!==newText.lastIndexOf(quote)) continue;
    const e=targets[0];
    moves.push({from:check.reference,to:e.fragmentId,start:e.start,end:e.end,line:e.line,
      method:'unique_exact_quote',requiresReview:true});
  }
  return moves;
}

function classify(before,after,moves) {
  if(!before.coverage.complete || !after.coverage.complete || [before,after].some(x=>
    x.status==='EVALUATION_INCOMPLETE'||x.reasons.includes('UNTRUSTED_INSTRUCTION_SIGNAL'))) return 'INCOMPLETE';
  if(['CONTRADICTED','AMBIGUOUS'].includes(after.status)) return 'CONFLICT';
  if(after.status==='PARTIALLY_SUPPORTED') return 'SCOPE';
  if(after.status!=='SUPPORTED') return before.status==='SUPPORTED'?'LOST':'UNVERIFIED';
  if(after.contextCount || before.contextCount) return 'CONTEXT';
  const bad=after.citations.filter(c=>c.status!=='VALID');
  if(bad.length) return bad.every(c=>moves.some(m=>m.from===c.reference))?'MOVED':'CITATION';
  if(before.status!==after.status || before.citations.some(c=>c.status!=='VALID') ||
    before.evidenceCount!==after.evidenceCount ||
    before.evidence.some((e,i)=>e.quote!==after.evidence[i]?.quote || e.relation!==after.evidence[i]?.relation ||
      e.documentId!==after.evidence[i]?.documentId) ||
    before.evidenceCount>before.evidence.length) return 'CHANGED';
  return 'UNCHANGED';
}

export async function reviewPolicyChange(input, {signal,onProgress,rule=currentRule}={}) {
  check([currentRule,transferRule,previousRule].includes(rule),'Unknown review rule');
  signal?.throwIfAborted();
  check(input && Object.keys(input).every(k=>['before','after','claims','beforeDate','afterDate'].includes(k)), 'Invalid change request');
  check(Array.isArray(input.claims) && input.claims.length>0 && input.claims.length<=impactLimits.claims,'Statement limit');
  const {beforeDate=null,afterDate=null}=input;
  check(!beforeDate || !afterDate || beforeDate<=afterDate,'Reversed dates');
  const claims=input.claims.map(claimOf);
  // Snapshot caller-owned values and validate all commitments before the first audit.
  const chunks=[];
  for(let i=0;i<claims.length;i+=limits.claims){
    const chunk=structuredClone(claims.slice(i,i+limits.claims));
    parseClaims({claims:chunk});
    chunks.push(chunk);
  }
  const sources=[sourcesOf(input.before,'Earlier policy'),sourcesOf(input.after,'Current policy')];
  const dates=[beforeDate,afterDate];
  const collections=await Promise.all(sources.map((docs,i)=>inspectCollection(docs,{asOf:dates[i]})));
  const versions=collections.map((s,i)=>summary(s,dates[i]));
  check(versions.every(v=>v.fragments*claims.length<=impactLimits.pairsPerVersion),'Pair limit');
  const uncertain=versions.some(v=>!v.fragments || v.documents.some(d=>d.active &&
    ((!v.asOf && (d.validFrom || d.validTo)) || d.warnings.includes('PDF_PAGE_WITHOUT_TEXT'))));
  const total=versions.reduce((n,v)=>n+v.fragments*claims.length,0);
  let completed=0,provider;
  const cache=createEvaluationCache(impactLimits.pairsPerVersion);
  // Evaluate snapshots independently. Only the original text-only local provider
  // can reuse scores. Each audit rebuilds the exact coordinates and graph.
  const results=[[],[]];
  for (const [i,collection] of collections.entries()) {
    const version=versions[i];
    const documents=collection.documents.map(d=>({id:d.id,name:d.name,text:d.text,extractor:d.extractor,
      spans:d.spans,validFrom:d.validFrom,validTo:d.validTo,derivedFrom:d.derivedFrom,
      sha256:d.hashScope==='declared_file_bytes'?d.sha256:null,warnings:d.extractionWarnings}));
    for (const batch of chunks) {
      signal?.throwIfAborted();
      const audit=await verifyAnswer({documents,asOf:dates[i],claims:batch,mode:'audit',cache,signal,
        onProgress:part=>onProgress?.({completed:completed+part.completed,total})});
      provider=audit.provider;
      version.calls+=audit.metrics.calls;
      version.reused+=audit.metrics.cacheHits;
      version.coverage.evaluated+=audit.coverage.evaluated;
      version.coverage.total+=audit.coverage.total;
      version.coverage.complete &&= audit.coverage.complete;
      version.audits.push(audit.auditId);
      results[i].push(...audit.claims);
      completed+=audit.coverage.total;
    }
  }
  signal?.throwIfAborted();
  const cuesBySide=collections.map((s,i)=>{
    const prior=cueIndex(s.fragments,results[i]);
    return rule===previousRule?prior:extendScope(s,collections[1-i],results[i],results[1-i],prior,rule===currentRule);
  });
  const totals=Object.fromEntries(categories.map(c=>[c,0]));
  const items=results[0].map((claim,i)=>{
    const current=results[1][i];
    const before=project(claim,cuesBySide[0][i]), after=project(current,cuesBySide[1][i]);
    const moves=remap(claim,current,collections);
    const category=uncertain?'INCOMPLETE':classify(before,after,moves);
    totals[category]++;
    return {id:'r'+(i+1),text:claim.text,kind:claim.kind,category,before,after,moves};
  });
  const changes={added:0,removed:0};
  const [oldDocs,newDocs]=collections.map(s=>new Map(s.documents.filter(d=>d.active).map(d=>[d.id,d])));
  for(const id of new Set([...oldDocs.keys(),...newDocs.keys()])) {
    if(!oldDocs.has(id) || !newDocs.has(id)) {
      const action=oldDocs.has(id)?'removed':'added';
      changes[action]+= (oldDocs.get(id)??newDocs.get(id)).text.split(/\r\n?|\n/u).length;
      continue;
    }
    for(const row of compareDocuments(oldDocs.get(id),newDocs.get(id))) {
      if(row.type!=='unchanged') changes[row.type]++;
    }
  }
  const report={schema,policy:POLICY,rule,provider,sourceTrust:'untrusted_document',automaticApproval:false,
    before:versions[0],after:versions[1],changes,totals,items};
  return {...report,reviewId:await sha256(canonical(report))};
}

export async function replayImpact(input,report){
  const fresh=await reviewPolicyChange(input,{rule:report?.rule});
  check(canonical(report)===canonical(fresh),'Review mismatch');
  return {status:'MATCH',reviewId:fresh.reviewId,claims:fresh.items.length,networkCalls:0,authenticityChecked:false};
}

// v1 workspace and queue files predate explicit rule selection. Recompute the
// two shipped versions and require a complete digest match. Never migrate notes.
export async function reviewForId(input,reviewId,options={}){
  check(typeof reviewId==='string'&&/^[a-f0-9]{64}$/.test(reviewId),'Invalid review ID');
  for(const rule of [currentRule,previousRule]){
    const report=await reviewPolicyChange(input,{...options,rule});
    if(report.reviewId===reviewId)return report;
  }
  throw new TypeError('Review mismatch');
}
