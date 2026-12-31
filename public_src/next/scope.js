// An inspectable warning about a restriction is not a judgment of entailment.
// Run only after exhaustive evaluation. No provider sees a reduced candidate list.
import {normalize} from './source.js';

export const contextMethods=Object.freeze(['topic_cue','adjacent_cue','footnote_cue','precedence_cue',
  'condition_cue','operation_cue','repeat_cue','reference_cue','revision_cue']);

function fold(value){
  return normalize(value).normalize('NFD').replace(/\p{M}/gu,'');
}

const restriction=/\b(?:only\s+(?:after|before|upon|with|on|by|once|while)|only\s+[^.!?;]{1,60}\s+(?:may|can|shall|are permitted to)|must|shall|requires?|required|mandatory|compulsory|precondition|prerequisite|conditional on|contingent on|prior (?:approval|consent|permission)|excluding|except|unless|(?:solo|unicamente|solamente)\s+(?:con|sin|si|para|tras|antes|cuando|despues|previa)|(?:solo|unicamente|solamente)\s+[^.!?;]{1,60}\s+(?:puede[n]?|podra[n]?|debe[n]?)|se (?:requiere[n]?|exige[n]?|necesita[n]?|precisa[n]?)|requier[ea]n?|obligatori[oa]s?|necesari[oa]s?|debe[n]?|debera[n]?|condicionad[oa]s? a[l]?|previ[oa] (?:autorizacion|aprobacion|presentacion|permiso)|salvo|excepto|sujet[oa]s? a)\b/u;
const inability=/\b(?:cannot|can['’]t|unable to|no longer|out of service|unavailable|no (?:se )?(?:puede[n]?|podra[n]?|admite[n]?|permite[n]?)|ya no|fuera de servicio|no disponible|ha[n]? dejado de)\b/u;
const repeat=/(?:^|[.!?;:]\s*)(?:(?:also|then|tambien)\s+)?(?:repeat|recheck|retest|inspect again|repetir|repita[n]?|volver a (?:verificar|comprobar))\b/u;
const note=/^(?:[*†‡]+|\[\d{1,3}\]|(?:note|nota)\s*\d*[:.])/u;
const limitingNote=/\b(?:excluding|excluded|exclusions?|except|unless|exclusiones?|excluid[oa]s?|excluy(?:e[n]?|endo)|salvo|excepto)\b/u;
const marker=/\b(?:must|shall|required|mandatory|obligatori[oa]s?|debe[n]?|se (?:requiere[n]?|necesita[n]?))\b/u;
const dependency=/\b(?:additional|second|another|beforehand|afterwards|this|these|either|both|also|again|tambien|segund[oa]|amb[oa]s|adicional|de nuevo|previa|para ello)\b/u;

export function candidateCue(text){
  const value=fold(text);
  if(inability.test(value))return 'operation_cue';
  if(repeat.test(value))return 'repeat_cue';
  if(restriction.test(value))return 'condition_cue';
  return null;
}

function warning(f,method){
  const {id:fragmentId,documentId,version,text:quote,start,end,line,page,section,paragraph}=f;
  return {method,relation:null,fragmentId,documentId,version,quote,start,end,line,page,section,paragraph};
}

function sameRegion(a,b){
  return a.documentId===b.documentId&&a.page===b.page&&a.section===b.section;
}

// Match only complete, explicit, case-sensitive identifiers such as QC-16.
// Ordinary words that happen to be document IDs must not bind every statement.
export function referencesIn(text){
  return new Set((text.match(/[\p{L}\d_-]+/gu)??[]).filter(s=>s.length<=64&&/[A-Za-z]/u.test(s)&&/\d/u.test(s)));
}

function indexSide(collection,other,refined){
  const key=f=>JSON.stringify([f.documentId,f.section,f.text]);
  const content=new Map();
  for(const f of other.fragments)if(f.active){
    const k=key(f);
    content.set(k,(content.get(k)??0)+1);
  }
  const active=collection.fragments.filter(f=>f.active);
  const fragments=new Map();
  const candidates=[];
  for(const [index,f] of active.entries()){
    const limiting=refined&&note.test(fold(f.text))&&limitingNote.test(fold(f.text));
    const method=limiting?'footnote_cue':candidateCue(f.text);
    const k=key(f);
    const changed=!content.get(k);
    if(!changed)content.set(k,content.get(k)-1);
    const header=f.text.startsWith('#');
    const info={f,method,changed,index,header,previous:active[index-1],next:active[index+1]};
    fragments.set(f.id,info);
    if(changed||method)candidates.push(info);
  }
  return {fragments,candidates};
}

function anchorsFor(claim,fragments){
  const on=new Set(),following=new Set(),references=new Set(),regions=new Set();
  const excerpts=new Map();
  for(const e of claim.evidence){
    const {index,f}=fragments.get(e.fragmentId);
    if(!excerpts.has(f.id))excerpts.set(f.id,[]);
    excerpts.get(f.id).push(e);
    on.add(index);
    following.add(index+1);
    regions.add(JSON.stringify([f.documentId,f.page,f.section]));
    for(const id of referencesIn(f.text+' '+(f.section??'')))if(id!==f.documentId)references.add(id);
  }
  return {on,following,references,regions,excerpts};
}

function outsideQuotes(f,excerpts){
  let rest='',offset=0;
  for(const e of excerpts.toSorted((a,b)=>a.start-b.start)){
    rest+=f.text.slice(offset,e.start-f.start)+' ';
    offset=e.end-f.start;
  }
  return rest+f.text.slice(offset);
}

// Only suggest a location for a lost sentence. Compare distinct words in
// the same document and section, reject ties and never manufacture a move.
function possibleRevision(old,candidates){
  const tokens=text=>new Set(fold(text).match(/[\p{L}\d]+/gu)??[]);
  const words=tokens(old.quote);
  let best=0,second=0,match;
  for(const {f,changed} of candidates){
    if(!changed||f.documentId!==old.documentId||f.section!==old.section)continue;
    const terms=tokens(f.text);
    let shared=0;
    for(const term of terms)if(words.has(term))shared++;
    if(shared<3)continue;
    const overlap=2*shared/(words.size+terms.size);
    if(overlap>best){
      second=best;
      best=overlap;
      match=f;
    }else second=Math.max(second,overlap);
  }
  return best>=0.65&&best-second>=0.15?match:null;
}

// Avoid quadratic scans across long documents. Indexed candidates are visited
// at most once per audited pair. Duplicate quotes keep distinct coordinates.
export function extendScope(collection,other,claims,otherClaims,signals,refined){
  const {fragments,candidates}=indexSide(collection,other,refined);
  return claims.map((claim,i)=>{
    const anchor=anchorsFor(claim,fragments);
    const known=new Set(signals[i].map(q=>q.fragmentId));
    const extra=[];
    if(!anchor.on.size&&claim.status==='INSUFFICIENT_EVIDENCE'){
      const supports=otherClaims[i].evidence.filter(e=>e.relation==='SUPPORTS');
      const candidate=supports.length===1&&possibleRevision(supports[0],candidates);
      if(candidate&&!known.has(candidate.id))extra.push(warning(candidate,'revision_cue'));
    }
    if(anchor.on.size){
      for(const {f,method,index,changed,header,previous,next} of candidates){
        if(known.has(f.id))continue;
        let cue=null;
        if(anchor.on.has(index)){
          // Look at the additional text outside the exact quoted sentence.
          if(method)cue=candidateCue(outsideQuotes(f,anchor.excerpts.get(f.id)));
        }else if(changed&&anchor.references.has(f.documentId)){
          cue='reference_cue';
        }else if(method&&anchor.regions.has(JSON.stringify([f.documentId,f.page,f.section]))){
          if(anchor.following.has(index)&&sameRegion(previous,f)){
            cue=method;
          }else if(header&&changed&&anchor.on.has(index+1)&&sameRegion(next,f))cue=method;
          else if(changed&&(method==='footnote_cue'||
            (note.test(fold(f.text))&&marker.test(fold(f.text))&&dependency.test(fold(f.text)))))cue='footnote_cue';
        }
        if(cue)extra.push(warning(f,cue));
      }
    }
    return [...signals[i],...extra];
  });
}
