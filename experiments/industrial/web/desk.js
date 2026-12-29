import { readDocument,renderPage } from '../../../public_src/next/files.js';
import { sha256 } from '../../../public_src/next/source.js';
import { reviewIndustrialChange } from '../guard.mjs';
const $=id=>document.getElementById(id);
const es={eyebrow:'DOCUMENTACIÓN CONTROLADA',title:'¿Qué hay que revisar cuando cambia una instrucción?',subtitle:'Compara revisiones, identifica decisiones afectadas y consulta el pasaje original. La revisión humana sigue siendo imprescindible.',sources:'01 · Versiones documentales',local:'Los documentos se procesan en esta pestaña. La demostración contiene procedimientos ficticios.',example:'Cargar PDF de ejemplo',earlier:'Procedimiento anterior',current:'Procedimiento revisado',annex:'Nuevo documento relacionado (opcional)',date:'Fecha de vigencia',remove:'Quitar documento relacionado',claims:'02 · Afirmaciones previas (una por línea; referencia opcional [sop:1])',run:'Comparar revisiones',cancel:'Cancelar',queue:'03 · Cola de revisión',export:'Exportar revisión JSON',evidence:'04 · Evidencia y decisión humana',footer:'Sin garantía de cumplimiento. Una cita sin cambios no demuestra que los requisitos relacionados sigan iguales. Sin llamadas a modelos, cobros ni subidas.',close:'Cerrar'};
const en=Object.fromEntries([...document.querySelectorAll('[data-i]')].map(e=>[e.dataset.i,e.textContent]));
let language=new URLSearchParams(location.search).get('lang')==='es'?'es':'en',revision=0,controller=null,result=null,selected=0,notes=[],sourceController=null;
const files={before:null,after:null,annex:null};
const t=(a,b)=>language==='es'?b:a;
function el(tag,props={},...children){const e=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='click')e.addEventListener('click',v);else if(k==='class')e.className=v;else e.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)e.append(c instanceof Node?c:document.createTextNode(String(c)));return e;}
function button(text,fn){return el('button',{type:'button',click:fn},text);}
function status(a,b){$('status').textContent=t(a,b);}
function sourceName(side){return side==='before'?t('Earlier','Anterior'):t('Current','Actual');}
function actionName(a){return {review:t('Review required','Requiere revisión'),keep:t('No change detected','Sin cambios detectados'),repair_citation:t('Repair citation','Reparar cita')}[a]??a;}
function syncLanguage(){document.documentElement.lang=language;for(const e of document.querySelectorAll('[data-i]'))e.textContent=(language==='es'?es:en)[e.dataset.i];$('language').textContent=language==='es'?'EN':'ES';if(result)draw();}
$('language').addEventListener('click',()=>{language=language==='en'?'es':'en';syncLanguage();});
function invalidate(){revision++;controller?.abort();controller=null;result=null;$('output').hidden=true;$('run').disabled=false;$('cancel').disabled=true;$('example').disabled=false;notes=[];}
function setFile(key,file){files[key]=file;$(key+'Meta').textContent=file?file.name+' · '+Math.round(file.size/1024*10)/10+' KB':'—';}
for(const key of Object.keys(files))$(key).addEventListener('change',()=>{invalidate();setFile(key,$(key).files[0]??null);});
for(const key of ['claims','beforeDate','afterDate'])$(key).addEventListener('input',invalidate);
$('removeAnnex').addEventListener('click',()=>{invalidate();$('annex').value='';setFile('annex',null);});
$('cancel').addEventListener('click',()=>{invalidate();status('Cancelled.','Cancelado.');});
const sampleFiles={before:'SOP-017-rev-A.pdf',after:'SOP-017-rev-B.pdf',annex:'QA-order-004.pdf'};
async function loadExample(){
 invalidate();const marker=revision;$('example').disabled=true;status('Loading local sample…','Cargando ejemplo local…');
 try{const loaded=await Promise.all(Object.entries(sampleFiles).map(async([key,name])=>{const r=await fetch('./fixtures/'+name);if(!r.ok)throw Error('Sample unavailable');return [key,new File([await r.arrayBuffer()],name,{type:'application/pdf'})];}));
 if(marker!==revision)return;for(const [key,file] of loaded){$(key).value='';setFile(key,file);}$('claims').value=['The operator opens a deviation within 24 hours. [sop:1]','Deviation numbers are unique. [sop:2]','Minor deviations may be closed by production. [sop:3]','Critical deviations are escalated immediately. [sop:4]','The record is kept electronically. [sop:5]'].join('\n');$('beforeDate').value='2026-01-01';$('afterDate').value='2026-02-01';status('Fictional PDF sample ready.','PDF ficticios preparados.');
 }catch{if(marker===revision)status('Sample could not be loaded.','No se pudo cargar el ejemplo.');}finally{if(marker===revision)$('example').disabled=false;}
}
$('example').addEventListener('click',loadExample);
function parseClaims(){return $('claims').value.split(/\r?\n/u).map(s=>s.trim()).filter(Boolean).map(s=>{const match=s.match(/\s*\[([A-Za-z0-9_-]+:\d+)\]$/u);return {text:match?s.slice(0,match.index).trim():s,citations:match?[match[1]]:[]};});}
$('run').addEventListener('click',async()=>{
 invalidate();const mine=revision,c=new AbortController();controller=c;const claimList=parseClaims();
 if(!files.before||!files.after||!claimList.length||claimList.length>100||claimList.some(x=>x.text.length>2000)){status('Select both revisions and 1–100 short statements.','Selecciona las dos revisiones y entre 1 y 100 afirmaciones breves.');return;}
 $('run').disabled=true;$('cancel').disabled=false;$('example').disabled=true;status('Reading files…','Leyendo archivos…');
 try{const captured={...files};const docs={};for(const key of Object.keys(captured)){if(captured[key])docs[key]={...await readDocument(captured[key],{signal:c.signal}),id:key==='annex'?'annex':'sop'};}
 if(mine!==revision)return;const input={before:{documents:[docs.before]},after:{documents:[docs.after,...(docs.annex?[docs.annex]:[])]},beforeDate:$('beforeDate').value||null,afterDate:$('afterDate').value||null,claims:claimList};
 const processed=await reviewIndustrialChange(input,{signal:c.signal,onProgress:({completed,total})=>{if(mine===revision)status('Checking '+completed+' / '+total,'Comprobando '+completed+' / '+total);}});
 if(mine!==revision)return;result={...processed,input,files:captured};selected=0;notes=processed.queue.items.map(()=>({decision:'pending',note:''}));$('output').hidden=false;draw();status('Review ready; no automatic approvals.','Revisión preparada; sin aprobaciones automáticas.');
 }catch(error){if(mine===revision&&!c.signal.aborted)status('Could not complete the review. Check files, dates and limits.','No se pudo completar la revisión. Comprueba los archivos, fechas y límites.');}
 finally{if(mine===revision){controller=null;$('run').disabled=false;$('cancel').disabled=true;$('example').disabled=false;}}
});
function draw(){
 const items=result.queue.items;const counts=Object.fromEntries(['review','keep','repair_citation'].map(a=>[a,items.filter(r=>r.action===a).length]));
 $('summary').replaceChildren(...Object.entries(counts).map(([a,n])=>el('div',{class:'metric'},el('b',{},n),el('span',{},actionName(a)))));
 const changes=result.queue.changes;
 $('scope').replaceChildren(t('Changed active sources: ','Fuentes vigentes modificadas: ')+changes.length+' · '+t('Relevance of changed related documents must be confirmed by a person.','Una persona debe confirmar la relevancia de los documentos relacionados modificados.'));
 for(const c of changes){const side=c.afterVersion?'after':'before';const doc=result.input[side].documents.find(d=>d.id===c.documentId);if(doc)$('scope').append(' ',button(doc.name,()=>showSource(side,c.documentId)));}
 $('rows').replaceChildren(...items.map((item,i)=>el('button',{type:'button',class:'row','aria-pressed':i===selected,click:()=>{selected=i;draw();}},el('span',{class:'badge '+item.action},actionName(item.action)),String(i+1).padStart(2,'0')+' · '+item.text,item.reason?el('span',{class:'metadata'},t('Pending related-source scope','Ámbito de fuente relacionada pendiente')):null,el('small',{class:'metadata'},notes[i].decision==='pending'?t('Pending human decision','Decisión humana pendiente'):t('Decision recorded','Decisión registrada')))));
 drawDetail();
}
function drawDetail(){
 const item=result.report.items[selected],q=result.queue.items[selected],note=notes[selected];
 const panels=['before','after'].map(side=>{const r=item[side],all=[...r.evidence,...r.context];return el('div',{class:'passage'},el('h3',{},sourceName(side)),el('div',{class:'metadata'},r.status+' · '+r.coverage.evaluated+'/'+r.coverage.total),...all.map(e=>el('div',{class:'quote'},e.quote,button((e.page?t('PDF page ','Página PDF ')+e.page:e.fragmentId)+' · '+t('Open source','Abrir fuente'),()=>showSource(side,e.documentId,e)))),!all.length?el('p',{class:'metadata'},t('No validated passage displayed. Inspect the complete source.','No se muestra ningún pasaje validado. Consulta la fuente completa.')):null);});
 const choice=el('select',{'aria-label':t('Human decision','Decisión humana')});for(const [value,name] of [['pending',t('Pending','Pendiente')],['update',t('Update required','Actualizar')],['unchanged',t('No action after human review','Sin acción tras revisión humana')],['uncertain',t('Uncertain / escalate','Incierto / escalar')]])choice.append(el('option',{value},name));choice.value=note.decision;choice.addEventListener('change',()=>{notes[selected].decision=choice.value;draw();});
 const text=el('textarea',{rows:3,maxlength:4000,'aria-label':t('Review notes','Notas de revisión')});text.value=note.note;text.addEventListener('input',()=>{notes[selected].note=text.value;});
 const pending=q.relatedSourceChanges.map(c=>{const side=c.afterVersion?'after':'before';return button(c.name,()=>showSource(side,c.documentId));});
 $('detail').replaceChildren(el('div',{class:'claim'},item.text),el('span',{class:'badge '+q.action},actionName(q.action)),el('p',{class:'metadata'},t('Base category: ','Categoría base: ')+q.nativeCategory),q.reason?el('div',{class:'notice'},t('Unresolved collection scope — the new or changed related source may affect this statement. This is not a proven contradiction.','Ámbito documental sin resolver: la fuente relacionada podría afectar a esta afirmación. No es una contradicción demostrada.'),...pending):null,el('div',{class:'passages'},...panels),el('label',{class:'notes'},el('span',{},t('Record your own decision','Registra tu propia decisión')),choice,text));
}
async function showSource(side,id,q){
 sourceController?.abort();const c=new AbortController();sourceController=c;
 const doc=result.input[side].documents.find(d=>d.id===id);
 if(!doc)return;const meta=result.report[side].documents.find(d=>d.id===id);
 $('sourceTitle').textContent=doc.name;$('sourceInfo').textContent=sourceName(side)+' · '+t('verified revision ','revisión verificada ')+(meta?.version??'—');$('canvasWrap').replaceChildren();$('geometry').textContent='';
 const text=$('sourceText');text.replaceChildren();let exact=false;
 if(q&&meta?.version===q.version&&Number.isInteger(q.start)&&Number.isInteger(q.end)&&q.start>=0&&q.end<=doc.text.length&&doc.text.slice(q.start,q.end)===q.quote){exact=true;text.append(doc.text.slice(0,q.start),el('mark',{},q.quote),doc.text.slice(q.end));}else if(q){text.textContent=t('Source mismatch. Run the review again.','Fuente no coincidente. Repite la revisión.');}else text.textContent=doc.text;
 if(!$('sourceDialog').open)$('sourceDialog').showModal();
 if(q&&!exact)return;
 const file=id==='annex'?result.files.annex:result.files[side];const pageNumber=q?.page??(!q?doc.spans?.find(s=>s.page)?.page:null);if(!pageNumber||!file?.name.toLowerCase().endsWith('.pdf'))return;
 try{const bytes=await file.arrayBuffer();if(await sha256(bytes)!==doc.sha256||c.signal.aborted)throw Error('File mismatch');
 const canvas=el('canvas',{role:'img','aria-label':t('Original PDF page ','Página original del PDF ')+pageNumber});await renderPage(new Blob([bytes]),pageNumber,canvas,{signal:c.signal});if(c.signal.aborted)return;
 const span=q?doc.spans?.find(s=>s.page===q.page&&s.start===q.start&&s.end===q.end):null;const rects=span?.rects??[];
 const ctx=canvas.getContext('2d');ctx.globalCompositeOperation='multiply';ctx.fillStyle='#ffcb4580';for(const r of rects)ctx.fillRect(r.x*canvas.width,r.y*canvas.height,r.width*canvas.width,r.height*canvas.height);ctx.globalCompositeOperation='source-over';$('canvasWrap').replaceChildren(canvas);
 $('geometry').textContent=!q?t('Original verified first page; no specific evidence has been established.','Primera página original verificada; no se ha establecido evidencia concreta.'):rects.length?t('Exact extracted run highlighted on the original verified PDF.','Tramo extraído exacto resaltado en el PDF original verificado.'):t('No exact rectangle available: original page displayed without a highlight.','Sin rectángulo exacto: se muestra la página original sin resaltar.');
 }catch{if(!c.signal.aborted)$('geometry').textContent=t('Original page could not be verified or displayed.','No se pudo verificar o mostrar la página original.');}
}
$('close').addEventListener('click',()=>$('sourceDialog').close());$('sourceDialog').addEventListener('close',()=>{sourceController?.abort();sourceController=null;});
$('export').addEventListener('click',()=>{
 if(!result)return;const data={schema:'tracedocs.industrial.review.export.experimental.v1',automaticApproval:false,reviewId:result.report.reviewId,queueId:result.queue.queueId,changes:result.queue.changes,decisions:result.queue.items.map((row,i)=>({id:row.id,nativeAction:row.nativeAction,action:row.action,reason:row.reason,decision:notes[i].decision,note:notes[i].note,moves:row.moves})),limitation:'Human notes unauthenticated; original document contents and provider credentials not exported.'};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a',{href:url,download:'TraceDocs-industrial-review.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
syncLanguage();await loadExample();
