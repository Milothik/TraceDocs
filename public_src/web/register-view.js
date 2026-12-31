import {el,block,txt,data,icon,btn,link,p,sheet,t,heading,label,category,statusLabel} from './common.js';
import {select} from '../studio/ui.js';
import {dependencyPath} from '../next/registry-graph.js';
import {changeImpact,causePath} from '../next/registry-read.js';
import {kindName,stateName,decisionName,eventName,why} from './register-copy.js';
import {showSource,emphasis,method} from './results.js';
import {decisionForm,entryForm,revisionForm} from './register-forms.js';

const sideName=side=>side==='after'?t('Current','Actual'):t('Earlier','Anterior');
const stamp=(view,id)=>{
  const row=view.rows.get(id),hit=view.hits.get(id);
  if(!row.requiresReview)return txt(stateName(row.state),'reg-tag ok');
  if(row.state==='ESCALATED'||row.state==='REVISE')return txt(stateName(row.state),'reg-tag warn');
  if(hit.category==='CONFLICT')return txt(category('CONFLICT'),'reg-tag risk');
  if(row.stale)return txt(t('Stale review','Revisión caducada'),'reg-tag warn');
  return txt(stateName(row.state),'reg-tag neutral');
};

function route(s,actions){
  const {view}=s.state;
  const path=dependencyPath(view,s.id);
  if(path.length===1)return null;
  const buttons=path.map((id,i)=>{
    const row=view.rows.get(id);
    return el('button',{type:'button',class:'reg-step','data-entry':id,
      'aria-pressed':String(s.id===id),onclick:()=>actions.pick(id,'path')},
      block('reg-stage',txt(String(i+1).padStart(2,'0'),'num'),txt(kindName(row.kind))),
      block('reg-meta',data(id),stamp(view,id)));
  });
  return el('section',{class:'reg-route','aria-label':t('Dependency path','Ruta de dependencias')},
    block('reg-ribbon',icon('graph',18),txt(t('One dependency path','Una ruta de dependencias')),
      p(t('Each step depends on the one before it.','Cada paso depende del anterior.'))),
    block('reg-steps',buttons));
}
function sources(view,actions){
  const list=block('sheet-body',
    p(t('These are the extracted texts for the selected revision. Check the original file before acting.',
      'Estos son los textos extraídos de la revisión seleccionada. Revisa el archivo original antes de actuar.')));
  for(const d of view.report.after.documents){
    const doc=view.documents.get(d.id);
    list.append(el('details',{class:'raw-version'},el('summary',{},data(d.id+' · '+d.name)),
      p(d.active?t('Active','Vigente'):t('Inactive','Inactivo'),' · '+d.fragments+' '+t('fragments','fragmentos')),
      d.warnings.length>0&&p(d.warnings.map(x=>data(x+' '))),
      el('pre',{dir:'auto',tabindex:'0'},doc.text),
      block('version',txt(t('Version','Versión')),el('code',{},d.version)),
      block('version',txt('SHA-256 · '+d.hashScope),el('code',{},d.sha256)),
      view.head===view.latestHead&&btn('text-btn',()=>{dialog.close();revisionForm(view,actions,d.id);},
        t('Update this source','Actualizar esta fuente'))));
  }
  const dialog=sheet(t('Sources','Fuentes'),list);
  dialog.classList.add('reader');
}
function passage(s,side,hit){
  const {view}=s.state;
  const record=hit[side];
  const snapshot=view.report[side];
  const other=hit[side==='before'?'after':'before'].evidence[0]?.quote;
  function show(q){
    const original=(side==='after'?view.documents:view.beforeDocuments).get(q.documentId);
    const doc=snapshot.documents.find(d=>d.id===q.documentId);
    showSource({...doc,asOf:snapshot.asOf},original,s.files.get(doc.sha256),sideName(side),q);
  }
  function excerpt(q){
    const position=(q.page?t('Page ','Página ')+q.page+' · ':'')+t('Line ','Línea ')+q.line;
    return block('reg-excerpt',q.relation===null&&txt(method(q.method),'reg-hint'),
      el('blockquote',{dir:'auto'},q.relation===null?q.quote:emphasis(q.quote,other,side)),
      btn('quote-link',()=>show(q),data(q.fragmentId,'cite'),txt(position),icon('external',15)));
  }
  const [first,...more]=record.evidence;
  return block('reg-passage '+side,
    block('reg-meta',txt(sideName(side)+' · '+snapshot.asOf),txt(statusLabel(record.status),'verdict '+record.status)),
    first?excerpt(first):p(t('No evidence selected. Check the full text.','Sin evidencia seleccionada. Revisa el texto completo.')),
    more.length>0&&el('details',{},el('summary',{},t('Other passages','Otros fragmentos')+' · '+more.length),more.map(excerpt)),
    record.citations.filter(c=>c.status!=='VALID').map(c=>p(data(c.reference),' · '+statusLabel(c.status))),
    record.context.length>0&&block('reg-cues',txt(t('Context only','Solo contexto')),record.context.map(excerpt)),
    (record.evidenceCount>record.evidence.length||record.contextCount>record.context.length)&&p(
      t('Excerpt limit reached. Inspect all sources.','Límite de fragmentos alcanzado. Revisa todas las fuentes.')));
}

function connected(view,id,actions){
  const entry=view.entries.get(id);
  const links=(title,keys)=>keys.length>0&&block('reg-links',txt(title),keys.map(key=>
    btn('text-btn',()=>actions.pick(key,'detail'),data(key),icon('arrow',14))));
  const children=[...view.entries.values()].filter(e=>e.dependsOn.includes(id)).map(e=>e.id);
  return block('reg-edges',links(t('Depends on','Depende de'),entry.dependsOn),
    links(t('Used by','Lo utiliza'),children),
    entry.watch.length>0&&p(t('Watching ','Vigila '),data(entry.watch.join(' · '))));
}

function detail(s,actions,latest){
  const {view}=s.state,id=s.id;
  const row=view.rows.get(id),entry=view.entries.get(id),hit=view.hits.get(id);
  const origin=causePath(view,id).at(-1);
  const {last,change}=row;
  const context=hit.after.contextCount+hit.before.contextCount;
  return el('section',{class:'reg-detail','aria-labelledby':'reg-statement'},
    block('reg-meta',block('reg-stage',data(id,'cite'),txt(kindName(entry.kind)),stamp(view,id)),
      latest&&btn('text-btn reg-edit',()=>entryForm(view,actions,entry),icon('marker',16),t('Edit entry','Editar elemento'))),
    el('h2',{id:'reg-statement',dir:'auto',tabindex:'-1'},entry.statement),
    row.stale&&origin!==id&&block('reg-notice',icon('graph',20),
      block('',p(hit.after.status==='SUPPORTED'?
        t('The source still supports this statement. Its earlier review relied on a step that changed.',
          'La fuente sigue respaldando la afirmación. Su revisión dependía de un paso que cambió.'):
        t('A prerequisite also needs attention.','También hay un requisito previo pendiente.')),
        btn('text-btn reg-cause',()=>actions.pick(origin,'detail'),t('Trace to ','Ir al origen '),data(origin),icon('arrow',16)))),
    row.requiresReview&&block('reg-why',
      txt(change.reasons.map(why).join(' · ')),
      change.documents.length>0&&data(change.documents.join(' · '),'cite'),
      change.sequence!==view.seq&&btn('text-btn',()=>actions.history(change.sequence),
        t('See event ','Ver evento ')+change.sequence,icon('arrow',15))),
    block('reg-pair reg-passages',passage(s,'before',hit),passage(s,'after',hit)),
    context>0&&p(t('Context alerts are possible restrictions. They do not prove or disprove the statement.',
      'Las alertas de contexto son posibles restricciones. No prueban ni refutan la afirmación.')),
    connected(view,id,actions),
    block('reg-decision',
      block('',el('strong',{},t('Human review','Revisión humana')),
        last?el('details',{class:'reg-last'},el('summary',{},
          (row.stale?t('Previous · ','Anterior · '):'')+decisionName(last.decision)+' · '+last.at.slice(0,10)),
          p(data(last.actor),' · '+last.at),p(data(last.note)),
          btn('text-btn',()=>actions.history(last.sequence),t('See recorded basis','Ver fundamento registrado'),icon('arrow',15))):
          p(t('No decision recorded.','Sin decisión registrada.')),
        row.blockers.length>0&&p(row.blockers.map(why).join(' · '))),
      latest&&btn('btn dark reg-decide',()=>decisionForm(row,actions),icon('marker',17),t('Record decision','Registrar decisión'))),
    el('details',{class:'reg-receipt'},el('summary',{},t('Coverage and receipt','Cobertura y recibo')),
      ['before','after'].map(side=>p(sideName(side)+' · '+hit[side].coverage.evaluated+' / '+hit[side].coverage.total+
        t(' pairs checked',' pares comprobados'))),
      p(view.report.rule+' · '+t('No automatic approval','Sin aprobación automática')),
      block('version',txt(t('Audit','Evaluación')),el('code',{},view.report.reviewId)),
      block('version',txt(t('History','Historial')),el('code',{},view.head))));
}
function queue(s,actions,latest){
  const {view}=s.state;
  const rows=[...view.rows.values()];
  const groups={all:rows,pending:rows.filter(r=>r.requiresReview),stale:rows.filter(r=>r.stale)};
  const options=[['all',t('All entries','Todos')],['pending',t('Pending','Pendientes')],['stale',t('Stale','Caducados')]]
    .map(([key,title])=>[key,title+' · '+groups[key].length]);
  return el('aside',{class:'reg-queue','aria-label':t('Entries','Elementos')},
    block('reg-meta',select(t('Filter entries','Filtrar elementos'),s.filter,options,value=>actions.filter(value,groups[value][0]?.id),'reg-filter'),
      select(t('Select an entry','Seleccionar elemento'),s.id,
        rows.map(row=>[row.id,row.id+' · '+stateName(row.state)+' · '+view.entries.get(row.id).statement.slice(0,70)]),
        id=>actions.pick(id,'select'),'reg-select'),
      latest&&btn('text-btn reg-add',()=>entryForm(view,actions),icon('plus',17),t('Add','Añadir'))),
    block('reg-list',groups[s.filter].length?groups[s.filter].map(row=>
      el('button',{type:'button',class:'reg-row','data-entry':row.id,'aria-current':String(row.id===s.id),
        onclick:()=>actions.pick(row.id,'row')},block('reg-meta',data(row.id,'cite'),stamp(view,row.id)),
        data(view.entries.get(row.id).statement,'reg-label'))):
      p(t('Nothing in this filter.','No hay elementos en este filtro.'))));
}

export function registerView(s,actions){
  const {view}=s.state;
  const {counts}=changeImpact(view);
  const latest=view.head===view.latestHead;
  const steps=view.history.map(h=>[String(h.sequence),h.sequence+' · '+eventName(h.op)+' · '+h.asOf]);
  const pending=counts.pending;
  const title=pending===0?t('Review recorded for all entries','Todos los elementos revisados'):
    pending===1?t('One entry needs review','Un elemento requiere revisión'):
    pending+t(' entries need review',' elementos requieren revisión');
  const warnings=[...new Set([...view.report.before.warnings,...view.report.after.warnings])];
  return [
    block('reg-top',block('',label(t('Dependency register','Registro de dependencias')),
      heading(1,title),block('reg-subtitle',data(view.name),s.dirty&&txt(t('Unsaved changes','Cambios sin guardar'),'reg-tag warn'))),
      block('actions',
        btn('btn quiet reg-files',actions.files,icon('source',17),t('Files','Archivos')),
        latest&&btn('btn quiet reg-update',()=>revisionForm(view,actions),icon('plus',17),t('Revision','Revisión')),
        btn('btn primary reg-save',actions.save,icon('download',17),t('Save a copy','Guardar copia')))),
    block('reg-history',select(t('Selected event','Evento seleccionado'),String(view.seq),steps,value=>actions.history(Number(value)),'reg-timeline'),
      !latest&&btn('text-btn',()=>actions.history(view.history.length),t('Return to latest','Volver al último'),icon('arrow',16)),
      btn('text-btn reg-sources',()=>sources(view,actions),icon('layers',17),t('Sources','Fuentes')+' · '+view.documents.size)),
    !latest&&p(t('Historical event. Changes are disabled. The saved copy contains the entire register.',
      'Evento histórico. La edición está desactivada. La copia incluye todo el registro.')),
    warnings.length>0&&el('details',{class:'condition'},el('summary',{},t('Source warnings','Alertas de las fuentes')+' · '+warnings.length),
      warnings.map(w=>p(data(w)))),
    route(s,actions),
    block('reg-layout',queue(s,actions,latest),detail(s,actions,latest)),
    block('reg-foot',p(t('Only declared dependencies and extracted text are checked. Inspect the sources. A recorded decision is not a verified signature.',
      'Solo se comprueban dependencias declaradas y texto extraído. Revisa las fuentes. Una decisión registrada no es una firma verificada.')),
      link('#review','text-btn',t('Compare documents','Comparar documentos'),icon('arrow',16)))
  ].filter(Boolean);
}
