import { el, block, txt, data, icon, btn, link, p, label, heading, alertText, sheet, t, lang, focus,
  badge, category, explanation, statusLabel, flash } from './common.js';
import { select } from '../studio/ui.js';
import { decisions } from './session.js';
import { exportMenu,decisionName } from './export.js';
import { compareQueue } from './handoff.js';
import { sha256 } from '../next/source.js';
import { renderPage } from '../next/files.js';
import { currentRule } from '../next/impact.js';

const earlier=()=>t('Earlier policy','Política anterior');
const current=()=>t('Current policy','Política actual');
const sideName=(side,s)=>s.sample==='sop'?
  (side==='before'?t('Earlier revision','Revisión anterior'):t('Current revision','Revisión actual')):
  side==='before'?earlier():current();
const day=value=>value?new Intl.DateTimeFormat(lang()==='es'?'es-ES':'en-GB',{day:'numeric',month:'short',year:'numeric',
  timeZone:'UTC'}).format(new Date(value)):t('No date','Sin fecha');
const count=n=>n.toLocaleString(lang());
const order=i=>String(i+1).padStart(2,'0');
const loc=q=>[q.page&&t('Page ','Página ')+q.page,q.line&&t('Line ','Línea ')+q.line,q.paragraph&&
  t('Para. ','Párr. ')+q.paragraph].filter(Boolean).join(' · ');
const sign=type=>type==='added'?'+':'−';
function pagePreview(dialog,file,snapshot,q){
  const controller=new AbortController();
  dialog.addEventListener('close',()=>controller.abort(),{once:true});
  const area=block('pdf-visual');
  const button=btn('btn quiet',async()=>{
    button.disabled=true;
    area.replaceChildren(txt(t('Rendering page…','Mostrando página…')));
    try{
      // Re-read and verify the bytes once. Render the checked copy only.
      const bytes=await file.arrayBuffer();
      if(await sha256(bytes)!==snapshot.sha256)throw new Error('File changed');
      controller.signal.throwIfAborted();
      const canvas=el('canvas',{'aria-label':t('Original PDF page ','Página original del PDF ')+q.page,role:'img'});
      await renderPage(new Blob([bytes]),q.page,canvas,{signal:controller.signal});
      controller.signal.throwIfAborted();
      // Never extrapolate run geometry onto a substring or another page.
      const run=snapshot.spans?.find(span=>span.page===q.page && span.start===q.start && span.end===q.end);
      const rects=run?.rects??[];
      const ctx=canvas.getContext('2d');
      ctx.globalCompositeOperation='multiply';
      ctx.fillStyle='#ffdb75ac';
      for(const r of rects)ctx.fillRect(r.x*canvas.width,r.y*canvas.height,r.width*canvas.width,r.height*canvas.height);
      ctx.globalCompositeOperation='source-over';
      const surface=el('div',{class:'pdf-surface',tabindex:'0'},canvas);
      area.replaceChildren(p(rects.length?t('Highlight follows the extracted text run. Check the original layout.',
        'El resaltado sigue el texto extraído. Comprueba el diseño original.'):t('No exact bounding box. Showing the unmarked page.',
        'Sin coordenadas exactas. Se muestra la página sin marcar.')),surface);
      if(rects.length)surface.scrollTop=Math.max(0,rects[0].y*canvas.clientHeight-surface.clientHeight/3);
      button.remove();
    }catch{
      if(!controller.signal.aborted){
        area.replaceChildren(alertText(t('Could not verify or display the original page. Reopen the PDF.',
          'No se pudo verificar o mostrar la página original. Abre el PDF de nuevo.')));
        button.disabled=false;
      }
    }
  },icon('source',17),t('View original page ','Ver página original ')+q.page);
  return block('pdf-preview',button,area);
}
function source(s,side,q){
  showSource(s.result.report[side],s.input[side],s.pdf[side],sideName(side,s),q);
}
export function showSource(doc,input,file,title,q){
  const text=input.text;
  if(doc.version!==q.version||q.start<0||q.end>text.length||q.quote!==undefined&&text.slice(q.start,q.end)!==q.quote){
    flash(t('Source mismatch. Run the review again.','La fuente no coincide. Vuelve a revisar.'));
    return;
  }
  const mark=el('mark',{},text.slice(q.start,q.end));
  const box=el('div',{class:'source-body',tabindex:'0',dir:'auto'},text.slice(0,q.start),mark,text.slice(q.end));
  const dialog=sheet(title,block('sheet-body',
    block('docname',icon('source'),data(doc.name),txt(day(doc.asOf))),
    block('location',txt(q.fragmentId,'cite'),txt(loc(q)),q.section&&data(q.section)),
    box,
    block('fineprint',t('Extracted text · UTF-16 range ','Texto extraído · intervalo UTF-16 '),
      txt('['+q.start+', '+q.end+')','num')),
    block('version',txt(t('Version','Versión')),el('code',{},doc.version)),
    block('version',txt('SHA-256 · '+doc.hashScope),el('code',{},doc.sha256)),
    p(doc.extractor)));
  dialog.classList.add('reader');
  if(q.page && file)box.after(pagePreview(dialog,file,input,q));
  else if(q.page)box.after(p(t('Only extracted text is included in a saved workspace.',
    'Una sesión guardada solo incluye el texto extraído.')));
  box.scrollTop=mark.offsetTop-box.clientHeight/3;
}
export function emphasis(text,other,side){
  if(!other||other===text)return [text];
  const tokens=s=>s.match(/[\p{L}\p{N}\p{M}]+|[^\p{L}\p{N}\p{M}]/gu)??[];
  const now=tokens(text),old=tokens(other);
  let start=0,end=0;
  while(start<Math.min(now.length,old.length)&&now[start]===old[start])start++;
  while(end<Math.min(now.length,old.length)-start && now.at(-end-1)===old.at(-end-1))end++;
  if(start+end===0 || start+end===now.length)return [text];
  return [now.slice(0,start).join(''),el('mark',{class:side},now.slice(start,now.length-end).join('')),now.slice(now.length-end).join('')];
}
function excerpt(s,side,quote,other){
  const open=()=>source(s,side,quote);
  return block('excerpt',el('blockquote',{dir:'auto'},emphasis(quote.quote,other,side)),
    btn('quote-link',open,txt('['+quote.fragmentId+']','cite'),txt(loc(quote)),icon('external',15)));
}
export const method=id=>({
  condition_cue:t('Possible requirement','Posible requisito'),
  operation_cue:t('Operational restriction','Restricción operativa'),
  repeat_cue:t('Additional check','Comprobación adicional'),
  reference_cue:t('Referenced document changed','Cambio en documento citado'),
  revision_cue:t('Possible replacement','Posible sustitución'),
  precedence_cue:t('Priority language','Indicio de prioridad'),footnote_cue:t('Footnote','Nota al pie'),
  adjacent_cue:t('Nearby condition','Condición cercana'),topic_cue:t('Related condition','Condición relacionada')
})[id]??id;
function passagePanel(s,side,row){
  const {report,citations}=s.result;
  const meta=report[side],record=row[side];
  const other=row[side==='before'?'after':'before'].evidence[0]?.quote;
  const more=record.evidence.slice(1);
  return block('passage '+side,block('passage-head',
    block('date-head',txt(sideName(side,s)),el('time',{datetime:meta.asOf},day(meta.asOf))),
    txt(statusLabel(record.status),'verdict '+record.status)),
    record.evidence.length?excerpt(s,side,record.evidence[0],other):
      p(t('No passage selected by the rules. Check the full text.','Las reglas no seleccionaron un fragmento. Comprueba el texto completo.')),
    more.length>0&&el('details',{},el('summary',{},t('More passages','Más fragmentos')+' · '+more.length),
      more.map(e=>block('extra',txt(statusLabel(e.relation),'verdict '+e.relation),excerpt(s,side,e)))),
    record.evidence.length<record.evidenceCount&&p(t('Passages shown','Fragmentos mostrados')+' '+record.evidence.length+' / '+record.evidenceCount),
    record.citations.map(c=>{
      const q=Object.hasOwn(citations[side],c.reference)&&citations[side][c.reference];
      const display=[icon(c.status==='VALID'?'check':'info',15),data('['+c.reference+']'),txt(statusLabel(c.status))];
      return q?btn('reference '+c.status,()=>source(s,side,q),display):block('reference',display);
    }));
}
function contextPanel(s,record,side){
  return record.context.length>0 && block('condition',block('condition-head',icon('info',17),
    el('strong',{},t('Context to check','Contexto por revisar')),txt(sideName(side,s))),
    record.context.map(q=>block('context-excerpt',txt(method(q.method)),excerpt(s,side,q))),
    record.context.length<record.contextCount&&p(t('Passages shown','Fragmentos mostrados')+' '+record.context.length+' / '+record.contextCount),
    p(t('A rule flagged this text for inspection. It has not been classified as supporting or contradicting the answer.',
      'Una regla señaló este texto para inspección. No se ha clasificado como respaldo ni como contradicción.')));
}
function navigation(s,rows,choose){
  const pos=rows.indexOf(s.row);
  const control=(name,dir,index)=>el('button',{class:'pager',type:'button','aria-label':name,
    disabled:index<0||index>=rows.length,onclick:()=>choose(rows[index])},icon(dir,17));
  return block('paging',control(t('Previous answer','Respuesta anterior'),'prev',pos-1),
    txt((pos+1)+' / '+rows.length,'num'),control(t('Next answer','Siguiente respuesta'),'next',pos+1));
}
function detail(s,rows,choose,rerender){
  const idx=s.row;
  const row=s.result.report.items[idx];
  const note=s.notes[idx];
  const toggle=select(t('Reviewer decision','Decisión del revisor'),note.decision,
    decisions.map(d=>[d,decisionName(d)]),value=>{
      note.decision=value;
      s.dirty=true;
      rerender('.decision select');
    });
  const area=el('textarea',{placeholder:t('What should change and why?','¿Qué debería cambiar y por qué?'),
    'aria-label':t('Reviewer notes','Notas del revisor'),maxlength:2000,autocomplete:'off',spellcheck:'false',
    oninput:e=>{note.note=e.target.value;s.dirty=true;}});
  area.value=note.note;
  const reasons=[...new Set([...row.before.reasons,...row.after.reasons])];
  return el('article',{class:'detail','aria-labelledby':'statement-title'},
    block('detail-top',block('flags',label((s.sample==='sop'?t('Item ','Punto '):t('Answer ','Respuesta '))+order(idx)),badge(row.category)),navigation(s,rows,choose)),
    el('h2',{id:'statement-title',tabindex:'-1',dir:'auto'},row.text),p(explanation(row.category)),
    row.moves.map(m=>block('move',icon('swap'),txt(t('Suggested reference','Referencia sugerida')),
      data('['+m.from+'] → ['+m.to+']','cite'))),
    row.category==='INCOMPLETE'&&block('condition',txt(t('Check the audit trail before continuing.','Revisa la trazabilidad antes de continuar.')),
      reasons.map(v=>el('code',{},v))),
    block('compare',passagePanel(s,'before',row),passagePanel(s,'after',row)),
    contextPanel(s,row.after,'after'),contextPanel(s,row.before,'before'),
    block('decision',block('decision-head',el('strong',{},t('Your decision','Tu decisión')),toggle),
      s.incoming&&block('incoming-note',icon('info',16),
        txt(t('Other queue · ','Otra cola · ')+decisionName(s.incoming.rows[idx].decision)+
          t(' · Reviewer unverified',' · Revisor sin verificar'))),area),
    el('details',{class:'technical'},el('summary',{},t('How this was checked','Cómo se comprobó')),
      p(t('Claim type','Tipo de afirmación')+' · '+row.kind),
      ['before','after'].map(side=>block('technical-column',txt(sideName(side,s)+' · '+row[side].coverage.evaluated+
        ' / '+row[side].coverage.total),row[side].reasons.map(r=>el('code',{},r)),
        row[side].evidence.map(e=>el('code',{},e.fragmentId+' · '+e.method+' · '+e.relation))))));
}
function answers(s,{rerender}){
  const report=s.result.report;
  const visible=(item,i)=>s.filter==='all'||(s.filter==='changes'&&item.category!=='UNCHANGED')||
    (s.filter==='pending'&&s.notes[i].decision==='pending')||item.category===s.filter;
  const rows=report.items.map((row,i)=>visible(row,i)?i:null).filter(n=>n!==null);
  if(!rows.includes(s.row))s.row=rows[0]??0;
  const choose=index=>{
    s.row=index;
    rerender('#statement-title');
    const card=s.root.querySelector('.detail');
    if(card && (card.getBoundingClientRect().top<0||innerWidth<=900))card.scrollIntoView({block:'start'});
    const selected=s.root.querySelector('.answer-row[aria-current="true"]');
    if(selected && innerWidth>900){
      const list=selected.parentElement;
      if(selected.offsetTop<list.scrollTop||selected.offsetTop+selected.offsetHeight>list.scrollTop+list.clientHeight)
        list.scrollTop=selected.offsetTop-list.clientHeight/3;
    }
  };
  const filter=select(t('Filter answers','Filtrar respuestas'),s.filter,[
    ['all',(s.sample==='sop'?t('All items','Todos los puntos'):t('All answers','Todas las respuestas'))+' · '+report.items.length],
    ['pending',t('Pending decision','Sin decisión')+' · '+s.notes.filter(n=>n.decision==='pending').length],
    ['changes',t('Flagged','Con alerta')+' · '+(report.items.length-report.totals.UNCHANGED)],
    ...Object.entries(report.totals).filter(([,n])=>n).map(([k,n])=>[k,category(k)+' · '+n])
  ],value=>{s.filter=value;s.row=-1;rerender('.queue-head select');});
  const jump=btn('icon-btn jump',()=>s.root.querySelector('.queue').classList.toggle('expanded'),icon('outline',20));
  jump.setAttribute('aria-label',t('Toggle answer list','Mostrar u ocultar lista de respuestas'));
  jump.setAttribute('aria-expanded','false');
  jump.addEventListener('click',()=>jump.setAttribute('aria-expanded',String(s.root.querySelector('.queue').classList.contains('expanded'))));
  const list=block('answer-list',rows.map(i=>{
    const row=report.items[i],note=s.notes[i],selected=s.row===i;
    return el('button',{type:'button',class:'answer-row','aria-current':String(selected),onclick:()=>choose(i)},
      txt(order(i),'num'),block('excerpt-title',data(row.text),block('row-foot',badge(row.category),
        note.decision!=='pending'&&txt(decisionName(note.decision),'human'))));
  }));
  return block('desk',el('aside',{class:'queue','aria-label':t('Answer queue','Lista de respuestas')},
    block('queue-head',icon('filter',18),filter,jump),list),
    rows.length?detail(s,rows,choose,rerender):block('empty',icon('claims',34),heading(2,t('No answers in this view','No hay respuestas en esta vista')),
      btn('text-btn',()=>{s.filter='all';rerender('.queue-head select');},t('Show all','Mostrar todas'))));
}
function editsView(s){
  const {edits}=s.result;
  let page=0,mode='all';
  const display=block('change-pages');
  const filter=select(t('Filter edits','Filtrar cambios'),mode,[['all',t('All edits','Todos los cambios')],
    ['unlinked',t('No displayed passage','Sin fragmento mostrado')],['added',t('Added','Añadidos')],['removed',t('Removed','Eliminados')]],
  value=>{mode=value;page=0;fill();});
  function fill(){
    const visible=edits.filter(r=>mode==='all'||mode==='unlinked'&&!r.linked||r.type===mode);
    const slice=visible.slice(page*50,page*50+50);
    const go=dir=>{page+=dir;fill();focus(display.querySelector('h3'));display.scrollIntoView({block:'start'});};
    display.replaceChildren(block('page-title',el('h3',{tabindex:'-1'},visible.length?
      (page*50+1)+'–'+(page*50+slice.length)+' / '+visible.length:t('No matching edits','No hay cambios que coincidan')),
      block('actions',page>0&&btn('text-btn',()=>go(-1),t('Previous','Anterior')),
        (page+1)*50<visible.length&&btn('text-btn',()=>go(1),t('Next','Siguiente')))),
      block('diff',slice.map(r=>block('diff-line '+r.type,
        txt(sign(r.type)+' '+r.line,'num'),data(r.text||' ','diff-text'),
        !r.linked&&txt(t('No passage','Sin fragmento'),'unlinked')))));
  }
  fill();
  return block('panel',block('page-title',heading(2,t('What changed','Qué ha cambiado')),filter),
    p(t('Red lines come from the earlier version. Green lines come from the current version. “No passage” means no visible quote or context points to that line. Check all changes for effects the rules missed.',
      'Las líneas rojas son de la versión anterior y las verdes, de la actual. «Sin fragmento» indica que ninguna cita visible ni contexto señala esa línea. Revisa todos los cambios por si las reglas omitieron alguna consecuencia.')),
    display);
}
function auditView(s){
  const {report}=s.result;
  const item=(name,value)=>block('metadata-row',el('dt',{},name),el('dd',{},data(value)));
  return block('panel',heading(2,t('Audit trail','Trazabilidad')),
    p(t('Coverage measures checked pairs in extracted text. It cannot establish that the extraction or interpretation was complete.',
      'La cobertura mide los pares comprobados en el texto extraído. No garantiza una extracción o interpretación completa.')),
    block('audit-columns',['before','after'].map(side=>{
      const v=report[side];
      return block('audit-card',heading(3,sideName(side,s)),el('dl',{},
        item(t('Source','Fuente'),v.name),item(t('As of','Fecha'),day(v.asOf)),
        item(t('Fragments','Fragmentos'),count(v.fragments)),item(t('Pairs','Pares'),count(v.coverage.evaluated)+' / '+count(v.coverage.total)),
        item(t('Local evaluations','Evaluaciones locales'),count(v.calls)),item(t('Reused','Reutilizados'),count(v.reused)),
        item(t('Extractor','Extractor'),v.extractor),item(t('Offset unit','Unidad de posición'),v.offsetUnit),
        item(t('Version','Versión'),v.version),item('SHA-256 · '+v.hashScope,v.sha256),
        item(t('Text hash','Hash de texto'),v.textHash),
        ...v.warnings.map(w=>item(t('Warning','Aviso'),w)),...v.audits.map(id=>item(t('Audit ID','ID de auditoría'),id))));
    })),
    el('dl',{class:'method'},item(t('Review ID','ID de revisión'),report.reviewId),
      item(t('Provider','Proveedor'),report.provider.id+' · '+report.provider.version),
      item(t('Rules','Reglas'),report.policy+' · '+report.rule),
      item(t('Approvals','Aprobaciones'),t('Human review required','Requiere revisión humana'))),
    p(t('IDs are reproducible digests. Source authenticity and reviewer identity have not been verified.',
      'Los identificadores son huellas reproducibles. No se ha verificado la autenticidad de las fuentes ni la identidad del revisor.')));
}
export function resultView(s,actions){
  const {report,edits}=s.result;
  const total=report.items.length;
  const alerts=total-report.totals.UNCHANGED;
  const pending=s.notes.filter(n=>n.decision==='pending').length;
  const unlinked=edits.filter(r=>!r.linked).length;
  const pages=[['answers','claims',(s.sample==='sop'?t('Checklist','Lista de control'):t('Answers','Respuestas')),total],
    ['edits','compare',(s.sample==='sop'?t('Changes','Cambios'):t('Policy edits','Cambios')),edits.length],['trail','trace',t('Audit trail','Trazabilidad'),null]];
  const title=s.sample==='sop'?t('Checklist alerts','Alertas de la lista')+' · '+alerts:alerts===0?t('No changes flagged','Sin alertas de cambios'):
    alerts===1?t('One answer flagged','Una respuesta con alerta'):alerts+t(' answers flagged',' respuestas con alerta');
  const coverage=[report.before,report.after].reduce((v,x)=>[v[0]+x.coverage.evaluated,v[1]+x.coverage.total],[0,0]);
  const documents=()=>sheet(t('Policy versions','Versiones de la política'),block('sheet-body',
    ['before','after'].map(side=>block('raw-version',heading(3,sideName(side,s)+' · '+day(report[side].asOf)),data(report[side].name),
      el('pre',{dir:'auto',tabindex:0},s.input[side].text)))));
  const warnings=[...report.before.warnings,...report.after.warnings];
  return block('results',
    report.rule!==currentRule&&block('condition',p(t('Historical rules. Save any notes before rerunning with the current rules. A new review starts with no decisions.',
      'Reglas anteriores. Guarda las notas antes de repetir la revisión con las reglas actuales. La nueva revisión empieza sin decisiones.'))),
    block('work-title',block('',label(s.sample==='sop'?t('Fictional · SOP-17 A → B · Checklist CL-04','Ficticio · SOP-17 A → B · Lista CL-04'):s.sample?t('Fictional example · Policy review','Ejemplo ficticio · Revisión de políticas'):
      t('Policy review','Revisión de políticas')),heading(1,title),
      block('tally',txt(t('Pending decisions','Decisiones pendientes')+' · '+pending+' / '+total),
        txt(count(coverage[0])+' / '+count(coverage[1])+t(' pairs checked',' pares comprobados')))),
      block('actions',s.sample?link('#review','btn quiet',icon('upload',16),t('Use my documents','Mis documentos')):
        btn('btn quiet',actions.reset,icon('clear',16),t('Clear review','Borrar revisión')),
        btn('btn primary',()=>exportMenu(s),icon('download',16),t('Export','Exportar')))),
    block('subnav',el('nav',{'aria-label':t('Review views','Vistas de la revisión')},
      pages.map(([page,id,name,n])=>el('button',{type:'button','data-view':page,'aria-pressed':String(s.tab===page),
        onclick:()=>{s.tab=page;actions.rerender('[data-view="'+page+'"]');}},icon(id,17),name,n!==null&&txt(n)))),
      block('tools',btn('text-btn compare-queue',()=>compareQueue(s,actions),icon('swap',16),
        t('Compare decisions','Comparar decisiones')),btn('text-btn',documents,icon('source',16),t('Sources','Fuentes')),
        btn('text-btn',actions.edit,icon('marker',16),t('Edit input','Editar datos')))),
    warnings.length>0&&block('warning-strip',icon('info',18),t('Only extracted text was evaluated. Check original files and extraction warnings in the audit trail.',
      'Solo se evaluó el texto extraído. Comprueba los archivos originales y los avisos en Trazabilidad.')),
    s.tab==='answers'?answers(s,actions):s.tab==='edits'?editsView(s):auditView(s),
    block('review-foot',block('fineprint',icon('info',16),t('Local rules can miss exceptions. Review the original before reuse.',
      'Las reglas locales pueden omitir excepciones. Revisa el original antes de reutilizar.')),
      s.tab==='answers'&&unlinked>0&&btn('text-btn',()=>{s.tab='edits';actions.rerender('[data-view="edits"]');},
        unlinked+t(' edits without a displayed passage',' cambios sin fragmento mostrado'),icon('arrow',16)),
      s.input.beforeDate&&s.input.afterDate&&btn('text-btn track-review',actions.track,icon('graph',16),
        t('Track these statements','Seguir estas afirmaciones'),icon('arrow',16)),
      s.sample&&btn('text-btn',actions.reset,t('Reset demo','Reiniciar demo'))));
}
