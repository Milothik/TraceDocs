import {el,block,txt,icon,btn,p,sheet,t,lang,heading,alertText,focus,announce,save,flash} from './common.js';
import {registerLimits} from '../next/registry-model.js';
import {registerGraph} from '../next/registry-graph.js';
import {maxSessionBytes} from './session.js';
import {issue} from './register-copy.js';
import {startForm} from './register-forms.js';
import {registerView} from './register-view.js';

const s={root:null,state:null,dirty:false,id:null,filter:'all',error:null,files:new Map(),worker:null,mode:'demo',locale:null};
export const hasUnsavedChanges=()=>s.dirty;
export const isChecking=()=>Boolean(s.worker);
const number=n=>String(n).padStart(3,'0');
const prefix=()=> 'tracedocs-'+number(s.state.view.seq)+'-'+s.state.view.head.slice(0,12);

function confirmReplace(replace){
  if(!s.dirty)return replace();
  const dialog=sheet(t('Replace this register?','¿Sustituir este registro?'),block('sheet-body',
    p(t('Unsaved changes in this tab will be lost. Save a copy first to keep them.',
      'Se perderán los cambios sin guardar de esta pestaña. Guarda una copia antes si deseas conservarlos.')),
    block('actions',btn('btn quiet',()=>dialog.close(),t('Cancel','Cancelar')),
      btn('btn dark',()=>{dialog.close();replace();},t('Continue','Continuar')))));
}

function draw(target){
  if(!s.root)return;
  const error=s.error&&alertText(issue(s.error));
  if(error)error.tabIndex=-1;
  let children;
  if(s.worker){
    children=[block('progress-state',
      heading(1,t('Checking history…','Comprobando historial…')),
      el('progress',{'aria-label':t('Events checked','Eventos comprobados')}),
      btn('btn quiet',()=>{stop();draw('start');},t('Cancel','Cancelar')))];
  }else if(!s.state){
    children=[block('reg-empty',icon('graph',40),heading(1,t('Dependency register','Registro de dependencias')),
      p(t('Open a local file or start with a source and an instruction.',
        'Abre un archivo local o comienza con una fuente y una instrucción.')),
      block('actions',btn('btn primary',()=>startForm(actions),t('New register','Nuevo registro')),
        btn('btn quiet reg-files',files,t('Files','Archivos'))))];
  }else children=registerView(s,actions);
  s.root.replaceChildren(...(error?[error]:[]),...children);
  if(!s.root.isConnected)return;
  for(const [container,selector,axis] of [['.reg-steps','.reg-step[aria-pressed=true]','Left'],
    ['.reg-list','.reg-row[aria-current=true]','Top']]){
    const pane=s.root.querySelector(container),item=pane?.querySelector(selector);
    if(!item)continue;
    const rect=pane.getBoundingClientRect(),pos=item.getBoundingClientRect();
    const diff=axis==='Left'?pos.left-rect.left-(rect.width-pos.width)/2:pos.top-rect.top-(rect.height-pos.height)/2;
    pane['scroll'+axis]+=diff;
  }
  const destination=error??(target==='detail'?s.root.querySelector('#reg-statement'):
    target==='path'?s.root.querySelector('.reg-step[aria-pressed=true]'):
    target==='select'?s.root.querySelector('.reg-select'):
    target==='filter'?s.root.querySelector('.reg-filter'):
    target==='start'?s.root:null);
  if(destination){
    focus(destination);
    if(target==='start'&&!error)window.scrollTo(0,0);
    else if(target==='detail'&&!error&&matchMedia('(max-width:720px)').matches)
      s.root.querySelector('.reg-detail').scrollIntoView({block:'start'});
    else destination.scrollIntoView({block:error?'start':'nearest',inline:'nearest'});
  }
}

function stop(){
  s.worker?.terminate();
  s.worker=null;
  s.error=null;
}

function run(message,extra={}){
  stop();
  const fail=code=>{stop();s.error=code;draw();};
  try{
    const worker=new Worker(new URL('./register-worker.js',import.meta.url),{type:'module'});
    s.worker=worker;
    draw();
    worker.onerror=worker.onmessageerror=()=>{if(s.worker===worker)fail('failed');};
    worker.onmessage=({data})=>{
      if(s.worker!==worker)return;
      if(data.progress){
        const meter=s.root.querySelector('progress');
        if(meter){
          meter.max=data.progress.total;
          meter.value=data.progress.completed;
        }
        return;
      }
      if(data.error)return fail(data.error);
      const {state}=data;
      const {view}=state;
      const fresh=!['append','history'].includes(message.action);
      if(fresh){
        s.files.clear();
        s.mode=message.action;
        s.dirty=['start','workspace'].includes(message.action);
        s.locale=message.locale??null;
      }
      if(message.action==='append'){
        s.mode='edited';
        s.dirty=true;
      }
      if(extra.pdf)for(const side of ['before','after']){
        const hash=message.review.input[side].sha256;
        if(hash&&extra.pdf[side])s.files.set(hash,extra.pdf[side]);
      }
      if(extra.file&&extra.document?.sha256)s.files.set(extra.document.sha256,extra.file);
      const preferred=extra.select??(fresh?null:s.id);
      s.id=view.entries.has(preferred)?preferred:view.entries.keys().next().value;
      s.filter='all';
      s.state=state;
      stop();
      draw('start');
      if(s.root.isConnected)announce(t('Register checked','Registro comprobado'));
    };
    worker.postMessage(message);
  }catch{fail('failed');}
}

function store(){
  const {journal}=s.state;
  save(JSON.stringify(journal),'tracedocs-'+number(journal.events.length)+'-'+journal.head.slice(0,12)+'.tracedocs.json');
  s.dirty=false;
  draw();
  flash(t('Download requested. Keep the entire history private.','Descarga solicitada. Guarda el historial completo en privado.'));
}

function files(){
  const option=(title,desc,action)=>btn('export-item',()=>{dialog.close();action();},icon('source',20),
    block('',el('strong',{},title),p(desc)));
  function load(action,title,desc){
    const reader=el('input',{type:'file',accept:'.json',hidden:true,'aria-label':title,onchange:async()=>{
      const file=reader.files[0];
      if(!file)return;
      reader.value='';
      try{
        const max=action==='read'?registerLimits.bytes:maxSessionBytes;
        if(!file.size||file.size>max)throw new Error('size');
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        if(!dialog.open)return;
        dialog.close();
        confirmReplace(()=>run({action,text,name:t('Imported statements','Afirmaciones importadas')}));
      }catch{
        dialog.close();
        s.error=action==='read'?'file':'workspace';
        draw();
      }
    }});
    return [reader,btn('export-item reg-'+action,()=>reader.click(),icon('upload',20),
      block('',el('strong',{},title),p(desc)))];
  }
  const dialog=sheet(t('Register files','Archivos de registro'),block('sheet-body',
    p(t('The register contains sources, superseded versions, labels and notes. Files are local and unencrypted.',
      'El registro incluye fuentes, versiones anteriores, identificaciones y notas. Los archivos son locales y no están cifrados.')),
    load('read',t('Open register','Abrir registro'),t('Recheck all events before opening.','Comprueba todos los eventos antes de abrir.')),
    option(t('New register','Nuevo registro'),t('Start with your own material.','Empieza con tu propio material.'),
      ()=>confirmReplace(()=>startForm(actions))),
    load('workspace',t('Import review workspace','Importar sesión de revisión'),
      t('Requires two dated snapshots. Previous notes and decisions stay in the original file.',
        'Requiere dos versiones con fechas. Las notas y decisiones se quedan en el archivo original.')),
    s.state&&option(t('Export graph','Exportar grafo'),t('JSON links, IDs and source locations. No source text or notes.',
      'Enlaces, identificadores y posiciones en JSON. Sin texto ni notas.'),
      ()=>save(JSON.stringify(registerGraph(s.state.view),null,2),prefix()+'-graph.json')),
    option(t('Fictional example','Ejemplo ficticio'),t('Open the five-entry training case.','Abre el ejercicio con cinco elementos.'),
      ()=>confirmReplace(()=>run({action:'demo',locale:lang()}))),
    s.state&&option(t('Clear this tab','Vaciar esta pestaña'),t('Saved copies remain on your device.','Las copias guardadas permanecen en el dispositivo.'),
      ()=>confirmReplace(()=>{
        stop();
        s.state=null;s.id=null;s.dirty=false;s.mode='empty';s.files.clear();draw('start');
      }))));
}
const actions={
  run,files,save:store,
  append(payload,extra){run({action:'append',journal:s.state.journal,head:s.state.view.head,payload},extra);},
  pick(id,target){
    s.id=id;
    if(target!=='row')s.filter='all';
    draw(target==='row'||(target==='path'&&matchMedia('(max-width:720px)').matches)?'detail':target);
  },
  history(at){run({action:'history',journal:s.state.journal,at});},
  filter(value,id){s.filter=value;if(id)s.id=id;draw('filter');}
};
export function openDesk(review){
  s.root=el('main',{class:'wrap work register',id:'content',tabindex:'-1'});
  if(review)run({action:'workspace',name:review.name,review:{input:review.input,reviewId:review.reviewId}},{pdf:review.pdf});
  else if(!s.worker&&s.mode==='demo'&&s.locale!==lang())run({action:'demo',locale:lang()},{select:s.id});
  else draw();
  return s.root;
}
