import { el, block, txt, data, icon, btn, link, p, label, heading, localNotice, alertText, focus, flash,
  sheet, t, lang, announce } from './common.js';
import { readDocument } from '../next/files.js';
import { sop } from './sop.js';
import { example } from './example.js';
import { currentRule } from '../next/impact.js';
import { emptyDraft, draftFrom, inputFrom, linesOf, freshNotes, maxSessionBytes } from './session.js';
import { resultView } from './results.js';

const sessions=new Map();
const create=sample=>({sample,locale:lang(),dirty:false,view:'edit',pdf:{},draft:sample===true?draftFrom(example(lang())):emptyDraft(),
  result:null,notes:[],incoming:null,row:0,tab:'answers',filter:'all',error:null,progress:null,controller:null,worker:null});
export const hasUnsavedChanges=()=>[...sessions.values()].some(s=>s.dirty);
const hasNotes=s=>s.notes.some(n=>n.decision!=='pending'||n.note);
function confirmAction(prompt,action) {
  const box=sheet(t('Check before continuing','Antes de continuar'),
    block('sheet-body',p(prompt),block('actions',
      btn('btn quiet',()=>box.close(),t('Cancel','Cancelar')),
      btn('btn dark',()=>{box.close();action();},t('Continue','Continuar')))));
}
function stop(s){
  s.worker?.terminate();
  s.controller?.abort();
  s.controller=s.worker=s.progress=null;
  s.view='edit';
}
async function runSample(s){
  if(s.sample!=='sop')return start(s);
  const controller=new AbortController();
  s.controller=controller;
  s.view='opening';
  draw(s);
  try{
    const {before,after,...plan}=sop(s.locale);
    const draft=draftFrom(plan);
    for(const [key,file] of Object.entries({before,after})){
      const {id,...source}=await readDocument(file,{signal:controller.signal});
      if(controller.signal.aborted)return;
      draft[key]=source;
    }
    s.pdf={before,after};
    s.draft=draft;
    start(s);
  }catch{if(!controller.signal.aborted)fail(s,'open');}
}
function reset(s){
  const clear=()=>{
    stop(s);
    Object.assign(s,create(s.sample));
    if(s.sample)runSample(s);
    else draw(s,true);
  };
  if(s.dirty||hasNotes(s))confirmAction(t('This clears the current documents, results and notes from this tab. Save a workspace first if you need them.',
    'Se borrarán de la pestaña los documentos, resultados y notas de esta revisión. Guarda antes una sesión si los necesitas.'),clear);
  else clear();
}
const errors=()=>({
  source:t('Provide both policy versions and at least one answer.','Añade las dos versiones y al menos una respuesta.'),
  limit:t('This review is too large. Use up to 100 statements of 2,000 characters, and at most 20,000 statement–fragment pairs per version. Split large batches.',
    'La revisión es demasiado grande. Usa hasta 100 afirmaciones de 2000 caracteres y 20 000 pares de afirmación y fragmento por versión. Divide los lotes grandes.'),
  date:t('The earlier date must be on or before the current date.','La fecha anterior no puede ser posterior a la actual.'),
  open:t('Could not read the file. Use UTF-8 text, a DOCX or a PDF with selectable text, up to 25 MiB. Check the original before retrying.',
    'No se pudo leer. Usa texto UTF-8, DOCX o PDF con texto seleccionable de hasta 25 MiB. Comprueba el original.'),
  restore:t('This workspace could not be verified. Use an unchanged TraceDocs workspace from the same rule version.',
    'No se pudo verificar la sesión. Usa un archivo de sesión de TraceDocs sin cambios de la misma versión de las reglas.'),
  check:t('Review failed. Use HTTPS or localhost in a recent browser and check the text, dates and references.',
    'Falló la revisión. Usa HTTPS o localhost en un navegador reciente y comprueba el texto, las fechas y las referencias.')
});
function fail(s,code){
  stop(s);
  s.error=code;
  draw(s);
  const target=s.root.querySelector('.error');
  target?.scrollIntoView({block:'center'});
  focus(target);
}
function start(s,session=null){
  const input=inputFrom(s.draft);
  if(!session){
    if(!input.before.text.trim()||!input.after.text.trim()||!input.claims.length)return fail(s,'source');
    if(input.claims.length>100||input.claims.some(c=>c.length>2000))return fail(s,'limit');
    if(input.beforeDate && input.afterDate && input.beforeDate>input.afterDate)return fail(s,'date');
  }
  stop(s);
  s.error=null;
  s.view='running';
  draw(s,true);
  try{
    const worker=new Worker(new URL('./impact-worker.js',import.meta.url),{type:'module'});
    s.worker=worker;
    worker.onerror=worker.onmessageerror=()=>{if(s.worker===worker)fail(s,'check');};
    worker.onmessage=({data})=>{
      if(s.worker!==worker)return;
      if(data.failed)return fail(s,data.failed);
      if(data.progress){
        s.progress=data.progress;
        updateProgress(s);
        return;
      }
      const {restored,...result}=data.result;
      const same=result.report.reviewId===s.result?.report.reviewId;
      stop(s);
      s.input=restored?.input??input;
      s.result=result;
      s.incoming=null;
      s.notes=restored?.notes??(same?s.notes:result.report.items.map(freshNotes));
      if(restored){
        s.draft=draftFrom(s.input);
        s.pdf={};
        s.dirty=false;
      }
      s.row=0;
      s.tab='answers';
      s.filter='all';
      s.view='result';
      draw(s,true);
      if(s.root?.isConnected){
        announce(t('Review ready','Revisión lista'));
        if(restored)flash(t('Workspace rechecked. Notes are not authenticated.',
          'Sesión comprobada. Las notas no están autenticadas.'));
      }
    };
    worker.postMessage(session?{session}:{input});
  }catch{fail(s,'check');}
}
function updateProgress(s){
  if(!s.progress)return;
  const {completed,total}=s.progress;
  const meter=s.root.querySelector('progress');
  if(meter){meter.max=total||1;meter.value=completed;}
  const number=s.root.querySelector('.counter');
  if(number)number.textContent=completed+' / '+total;
}
function busy(s){
  const opening=s.view==='opening';
  return block('progress-state',icon(opening?'source':'compare',42),
    heading(1,opening?t('Reading the file…','Leyendo el archivo…'):t('Checking both versions…','Revisando ambas versiones…')),
    el('progress',{'aria-label':t('Progress','Progreso')}),txt('','counter'),localNotice(),
    btn('btn quiet',()=>{stop(s);draw(s,true);announce(t('Cancelled','Cancelado'));},t('Cancel','Cancelar')));
}

async function ingest(s,key,file){
  const code=key==='session'?'restore':'open';
  const controller=new AbortController();
  s.controller=controller;
  s.view='opening';
  draw(s,true);
  try{
    if(!file?.size)throw new Error('Empty file');
    if(key==='session'){
      if(file.size>maxSessionBytes)throw new Error('Limit');
      const session=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(!controller.signal.aborted)start(s,session);
      return;
    }
    const claims=key==='statements';
    if(!(claims?/\.txt$/iu:/\.(?:docx|pdf|txt|md)$/iu).test(file.name))throw new Error('Format');
    if(claims && file.size>1_000_000)throw new Error('Limit');
    const {id,...source}=await readDocument(file,{signal:controller.signal});
    if(controller.signal.aborted)return;
    if(claims && (source.text.length>205000 || linesOf(source.text).length>100))return fail(s,'limit');
    s.draft[key]=claims?source.text:source;
    if(!claims)s.pdf[key]=/\.pdf$/iu.test(file.name)?file:null;
    s.dirty=true;
    s.error=null;
    stop(s);
    draw(s,true);
    flash(t('File opened locally','Archivo abierto en local'));
  }catch{if(!controller.signal.aborted)fail(s,code);}
}
function upload(s,key,labelText,accept,css='text-btn'){
  const file=el('input',{type:'file',accept,hidden:true,'aria-label':labelText,onchange:()=>{
    const chosen=file.files[0];
    file.value='';
    if(!chosen)return;
    if(key==='session'&&s.dirty)confirmAction(t('Opening a saved workspace replaces this draft if verification succeeds.',
      'Al verificar la sesión guardada, se sustituirá el borrador.'),()=>ingest(s,key,chosen));
    else ingest(s,key,chosen);
  }});
  return block('picker',file,btn(css,()=>file.click(),icon('upload',16),labelText));
}
function dropzone(panel,s,key){
  panel.addEventListener('dragover',e=>{e.preventDefault();panel.classList.add('drop');});
  panel.addEventListener('dragleave',()=>panel.classList.remove('drop'));
  panel.addEventListener('drop',e=>{
    e.preventDefault();
    panel.classList.remove('drop');
    if(e.dataTransfer?.files?.length===1)ingest(s,key,e.dataTransfer.files[0]);
    else fail(s,'open');
  });
  return panel;
}
function documentPanel(s,key,number,title){
  const d=s.draft,source=d[key],date=key+'Date';
  const description=block('file-label');
  const meta=()=>{
    const doc=d[key];
    description.replaceChildren(icon('source',15),doc.name?data(doc.name):txt(t('Pasted text','Texto pegado')),
      txt(' · '+doc.text.length.toLocaleString(lang())+' '+t('characters','caracteres')),
      doc.warnings?.length?txt(t(' · Check extraction',' · Comprueba la extracción'),'warn'):'');
  };
  const editor=el('textarea',{id:key,spellcheck:'false',autocomplete:'off',maxlength:2000000,
    'aria-describedby':key+'-info',placeholder:t('Paste text or drop a document here…','Pega texto o arrastra un documento aquí…'),
    oninput:e=>{
      // Any edit invalidates all file-byte and layout metadata.
      s.pdf[key]=null;d[key]={text:e.target.value};s.dirty=true;meta();
    }});
  editor.value=source.text;
  description.id=key+'-info';
  meta();
  const panel=el('section',{class:'editor-card'},
    block('editor-title',el('label',{for:key},txt(number,'num'),title),upload(s,key,t('Open file','Abrir archivo'),'.md,.txt,.pdf,.docx')),
    editor,description,el('label',{class:'date-field'},txt(t('As of (optional)','Fecha (opcional)')),
      el('input',{type:'date',value:d[date],min:'0001-01-01',max:'9999-12-31',
        'aria-label':title+' · '+t('As of','Fecha'),oninput:e=>{d[date]=e.target.value;s.dirty=true;}})));
  return dropzone(panel,s,key);
}
function statementPanel(s){
  const count=txt('','counter');
  const update=()=>{count.textContent=linesOf(s.draft.statements).length+' / 100';};
  update();
  const editor=el('textarea',{id:'statements',maxlength:205000,autocomplete:'off',spellcheck:'false',
    placeholder:t('We keep audit logs for 90 days. [policy:2]\nCustomers can request a refund within 14 days.',
      'Conservamos los registros durante 90 días. [policy:2]\nSe puede solicitar un reembolso en 14 días.'),
    'aria-describedby':'statement-help',oninput:e=>{s.draft.statements=e.target.value;s.dirty=true;update();}});
  editor.value=s.draft.statements;
  return dropzone(el('section',{class:'editor-card statements'},
    block('editor-title',el('label',{for:'statements'},txt('03','num'),t('Answers to check','Respuestas que revisar')),
      upload(s,'statements',t('Open TXT','Abrir TXT'),'.txt')),editor,
    block('help-row',el('p',{id:'statement-help'},t('One claim per line. Optionally add an earlier fragment reference such as [policy:2].',
      'Una afirmación por línea. Puedes indicar un fragmento anterior como [policy:2].')),count)),s,'statements');
}
function editor(s){
  const prompt=t('Changing the input starts a new review. Your decisions and notes will stay with the previous version only. Save it before changing the text.',
    'Cambiar la entrada inicia otra revisión. Las decisiones y notas solo corresponden a la versión anterior. Guarda la sesión antes de editar.');
  const submit=()=>{
    if(hasNotes(s)&&(s.result?.report.rule!==currentRule||JSON.stringify(s.input)!==JSON.stringify(inputFrom(s.draft))))confirmAction(prompt,()=>start(s));
    else start(s);
  };
  const error=s.error&&alertText(errors()[s.error]);
  if(error)error.tabIndex=-1;
  return block('editor',
    block('work-title',block('',label(t('Policy review','Revisión de políticas')),heading(1,t('Compare two versions','Compara dos versiones')),
      p(t('Use TXT, Markdown, DOCX body text or a PDF with a text layer. Up to 25 MiB per file.',
        'Usa TXT, Markdown, cuerpo de DOCX o PDF con capa de texto. Hasta 25 MiB por archivo.'))),
      block('actions',s.sample?link('#review','btn quiet',t('My documents','Mis documentos')):
        [upload(s,'session',t('Open workspace file','Abrir sesión'),'.json','btn quiet'),link('#demo','btn quiet',t('Try the demo','Probar la demo'))])),
    block('editor-grid',documentPanel(s,'before','01',t('Earlier policy','Política anterior')),
      documentPanel(s,'after','02',t('Current policy','Política actual')),statementPanel(s)),
    error,
    block('run-bar',localNotice(),block('actions',
      btn('text-btn',()=>reset(s),s.sample?t('Reset example','Restablecer ejemplo'):t('Clear all','Borrar todo')),
      btn('btn primary',submit,t('Review answers','Revisar respuestas'),icon('arrow',18)))),
    block('fineprint',icon('info',16),t('Local rules may miss indirect conditions. Only extracted text is checked. No OCR. Editing file text removes its file and page references.',
      'Las reglas locales pueden omitir condiciones indirectas. Solo se comprueba el texto extraído. Sin OCR. Editar un archivo elimina sus referencias de archivo y página.')));
}
function draw(s,move=false){
  if(!s.root)return;
  const rerender=(focusTarget=null)=>{
    draw(s);
    if(focusTarget)focus(s.root.querySelector(focusTarget));
  };
  const edit=()=>{
    if(hasNotes(s))confirmAction(t('Changes to either document or the answer list invalidate existing decisions. Export them before continuing.',
      'Cambiar documentos o respuestas invalida tus decisiones. Expórtalas antes de continuar.'),()=>{s.view='edit';draw(s,true);});
    else{s.view='edit';draw(s,true);}
  };
  const track=()=>confirmAction(t(
    'Start a new register with both dated sources and their statements? It will replace any register in this tab, including unsaved edits. Your comparison stays here. Notes and decisions do not transfer.',
    '¿Crear un registro con las dos fuentes fechadas y sus afirmaciones? Sustituirá el registro de esta pestaña, incluidos los cambios sin guardar. La comparación sigue aquí. No se transfieren notas ni decisiones.'
  ),()=>s.trackReview(s.input,s.result.report.reviewId,s.pdf,s.sample==='sop'?t('Fictional · SOP-17','Ficticio · SOP-17'):
    s.sample?t('Fictional · Service policy','Ficticio · Política de servicio'):t('Imported statements','Afirmaciones importadas')));
  const view=s.view==='result'?resultView(s,{edit,rerender,track,reset:()=>reset(s)}):s.view==='edit'?editor(s):busy(s);
  s.root.replaceChildren(view);
  updateProgress(s);
  if(move&&s.root.isConnected){window.scrollTo(0,0);focus(s.root);}
}
export function workspace(page,trackReview){
  const sample=page==='sop'?'sop':page==='demo';
  let s=sessions.get(page);
  if(!s || (sample && s.locale!==lang() && !s.dirty && !s.incoming && !hasNotes(s))){
    if(s)stop(s);
    s=create(sample);
    sessions.set(page,s);
  }
  s.trackReview=trackReview;
  s.root=el('main',{id:'content',class:'wrap work',tabindex:'-1'});
  if(sample && !s.result && !s.worker && !s.controller && !s.error && !s.dirty)runSample(s);
  else draw(s);
  return s.root;
}
