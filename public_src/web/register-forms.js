import {el,block,txt,data,icon,btn,p,sheet,t,alertText,focus} from './common.js';
import {select} from '../studio/ui.js';
import {readDocument} from '../next/files.js';
import {dispositions,entryKinds} from '../next/registry-model.js';
import {decisionName,kindName,why} from './register-copy.js';

const day=()=>new Date().toISOString().slice(0,10);
const field=(name,element)=>el('label',{class:'reg-field'},txt(name),element);
const input=(name,value='',more={})=>{
  const node=el('input',{type:'text',name,autocomplete:'off',maxlength:100,required:true,...more});
  node.value=value;
  return node;
};
const code=(name,value)=>input(name,value,{maxlength:64,pattern:'[A-Za-z0-9][A-Za-z0-9_\\-]{0,63}',spellcheck:'false'});
const date=(initial=day())=>input('asOf',initial,{type:'date',min:initial});
const area=(name,value,max=2000)=>{
  const node=el('textarea',{name,dir:'auto',required:true,maxlength:max,autocomplete:'off'});
  node.value=value;
  return node;
};
const row=(...children)=>block('reg-pair',...children);

function form(title,primary,children,submit){
  const button=el('button',{class:'btn primary',type:'submit'},primary);
  const errors=block('reg-error');
  const box=el('form',{class:'sheet-body reg-form',autocomplete:'off',onsubmit:event=>{
    event.preventDefault();
    try{
      submit();
      modal.close();
    }catch{errors.replaceChildren(alertText(t('Check the required fields.','Comprueba los campos obligatorios.')));}
  }},children,errors,block('actions',btn('btn quiet',()=>modal.close(),t('Cancel','Cancelar')),button));
  const modal=sheet(title,box);
  modal.classList.add('reg-dialog');
  return {modal,button};
}

function sourceEditor(){
  let source,file,controller;
  const name=input('source-name','',{maxlength:300});
  const body=area('text','',2000000);
  const status=block('fineprint');
  const chooser=el('input',{type:'file',hidden:true,accept:'.txt,.md,.docx,.pdf','aria-label':t('Choose source','Elegir fuente')});
  const choose=btn('text-btn',()=>chooser.click(),icon('upload',16),t('Load a file','Cargar un archivo'));
  const part=block('reg-source-input',field(t('Revision name','Nombre de revisión'),name),
    field(t('Source text','Texto de la fuente'),body),choose,chooser,status,
    p(t('TXT, MD, DOCX body or text PDF up to 25 MiB. Editing the text removes file coordinates.',
      'TXT, MD, cuerpo de DOCX o PDF con texto hasta 25 MiB. Editar el texto elimina las coordenadas del archivo.')));
  function stop(){
    controller?.abort();
    controller=null;
    body.readOnly=false;
  }
  function load(doc,pdf){
    stop();
    source=doc;
    file=pdf;
    name.value=doc?.name??'';
    body.value=doc?.text??'';
    status.replaceChildren(doc?.sha256?data(doc.sha256.slice(0,16)+'…'):'');
  }
  body.addEventListener('input',()=>{
    file=null;
    source=null;
    status.replaceChildren();
  });
  function bind({modal,button}){
    modal.addEventListener('close',stop);
    chooser.addEventListener('change',async()=>{
      const selected=chooser.files[0];chooser.value='';
      if(!selected)return;
      stop();
      controller=new AbortController();
      const {signal}=controller;
      body.readOnly=true;
      button.disabled=true;
      status.replaceChildren(t('Extracting locally…','Extrayendo en local…'));
      try{
        const doc=await readDocument(selected,{signal});
        if(signal.aborted)return;
        load(doc,/\.pdf$/iu.test(selected.name)?selected:null);
        button.disabled=false;
      }catch{
        if(signal.aborted)return;
        stop();
        button.disabled=false;
        status.replaceChildren(alertText(t('File could not be read. The previous text remains.','No se pudo leer el archivo. Se mantiene el texto anterior.')));
      }
    });
  }
  function values(id){
    if(controller||!body.value.trim())throw new Error('Empty or reading');
    return {doc:{...(source??{text:body.value}),id,name:name.value.trim()},file};
  }
  return {part,load,values,bind,stop};
}

export function startForm(actions){
  const name=input('name','',{maxlength:140}),asOf=input('asOf',day(),{type:'date'});
  const doc=code('documentId','SOP-01'),entry=code('entryId','REQ-01');
  const editor=sourceEditor(),statement=area('statement','');
  const dialog=form(t('New register','Nuevo registro'),t('Start register','Crear registro'),[
    p(t('Begin with one source and one requirement. Add more documents and dependencies from the register.',
      'Empieza con una fuente y un requisito. Añade más documentos y dependencias desde el registro.')),
    row(field(t('Register name','Nombre del registro'),name),field(t('Effective day','Fecha de vigencia'),asOf)),
    field(t('Document ID','ID del documento'),doc),editor.part,
    field(t('Requirement ID','ID del requisito'),entry),
    field(t('Statement to check','Afirmación que revisar'),statement)
  ],()=>{
    const {doc:document,file}=editor.values(doc.value);
    actions.run({action:'start',payload:{op:'start',name:name.value,asOf:asOf.value,documents:[document],
      entries:[{id:entry.value,kind:'requirement',statement:statement.value.trim()}]}},{file,document,select:entry.value});
  });
  editor.bind(dialog);
  focus(name);
}

export function revisionForm(view,actions,initial){
  const asOf=date(view.asOf);
  const keys=[...view.documents.keys()];
  const id=code('documentId','');
  const editor=sourceEditor();
  const picker=select(t('Document','Documento'),initial??keys[0],
    [...keys.map(key=>[key,key+' · '+view.documents.get(key).name]),
      ['+new',t('Add a document','Añadir documento')],['+date',t('Advance date only','Solo avanzar la fecha')]],
    ()=>show());
  const group=block('reg-source-input');
  const dialog=form(t('Record a revision','Registrar revisión'),t('Check impact','Comprobar impacto'),[
    field(t('Effective day','Fecha de vigencia'),asOf),field(t('Document','Documento'),picker),group,
    p(t('Existing records remain in the file. Earlier reviews may require another check.',
      'Los datos anteriores permanecen en el archivo. Puede que debas repetir alguna revisión.'))
  ],()=>{
    const payload={op:'revise',asOf:asOf.value};
    if(picker.value==='+date'){
      if(asOf.value<=view.asOf)throw new Error('Date');
      actions.append(payload);
      return;
    }
    const adding=picker.value==='+new';
    const key=adding?id.value:picker.value;
    if(adding&&view.documents.has(key))throw new Error('Duplicate');
    const {doc,file}=editor.values(key);
    const old=view.documents.get(key);
    for(const field of ['validFrom','validTo','derivedFrom'])if(old?.[field]!==undefined)doc[field]=old[field];
    if(old&&old.name===doc.name&&old.text===doc.text&&old.sha256===doc.sha256&&asOf.value===view.asOf)
      throw new Error('No change');
    payload.documents=[doc];
    actions.append(payload,{file,document:doc});
  });
  function show(){
    dialog.button.disabled=false;
    editor.load(view.documents.get(picker.value));
    if(picker.value==='+date'){
      group.replaceChildren();
      return;
    }
    group.replaceChildren(...(picker.value==='+new'?[field(t('New document ID','ID del nuevo documento'),id)]:[]),editor.part);
  }
  editor.bind(dialog);
  show();
}

function choices(title,options,selected){
  const boxes=options.map(([id,text])=>el('input',{type:'checkbox',value:id,checked:selected.includes(id),
    'aria-label':id+' · '+text}));
  return {node:boxes.length?el('fieldset',{class:'reg-choices'},el('legend',{},title),options.map(([id,text],i)=>
    el('label',{},boxes[i],data(id+' · '+text)))):null,
    values:()=>boxes.filter(b=>b.checked).map(b=>b.value)};
}

export function entryForm(view,actions,existing){
  const id=code('entryId',existing?.id??'');
  id.readOnly=!!existing;
  const statement=area('statement',existing?.statement??'');
  const kind=select(t('Type','Tipo'),existing?.kind??'instruction',entryKinds.map(k=>[k,kindName(k)]),()=>{});
  const refs=input('refs',existing?.citations.join(', ')??'',{required:false,maxlength:1300,placeholder:'SOP-01:2, WI-02:4'});
  const parents=choices(t('Depends on these entries','Depende de estos elementos'),
    [...view.entries.values()].filter(e=>e.id!==existing?.id).map(e=>[e.id,e.statement.slice(0,90)]),existing?.dependsOn??[]);
  const watches=choices(t('Watch all changes to these documents','Vigilar cualquier cambio en estos documentos'),
    [...view.documents.values()].map(d=>[d.id,d.name]),existing?.watch??[]);
  form(existing?t('Edit entry','Editar elemento'):t('Add entry','Añadir elemento'),t('Check impact','Comprobar impacto'),[
    row(field(t('Entry ID','ID del elemento'),id),field(t('Type','Tipo'),kind)),
    field(t('One statement','Una afirmación'),statement),
    field(t('Optional fragment references','Referencias opcionales a fragmentos'),refs),
    p(t('All active documents are checked. Declare extra dependencies explicitly. Do not introduce cycles.',
      'Se revisan todos los documentos activos. Indica las dependencias adicionales sin introducir ciclos.')),
    parents.node,watches.node
  ],()=>{
    if(!existing&&view.entries.has(id.value))throw new Error('Existing');
    const entry={id:id.value,kind:kind.value,statement:statement.value.trim(),
      citations:refs.value.split(/[\s,]+/u).filter(Boolean),dependsOn:parents.values(),watch:watches.values()};
    actions.append({op:'revise',asOf:view.asOf,entries:[entry]},{select:entry.id});
  });
}

export function decisionForm(row,actions){
  const actor=input('actor'),note=area('note','');
  const options=dispositions.filter(d=>d!=='retain'||!row.blockers.length);
  const choice=select(t('Decision','Decisión'),'pending',options.map(d=>[d,decisionName(d)]),()=>{});
  form(t('Record decision','Registrar decisión'),t('Record decision','Registrar decisión'),[
    data(row.id,'cite'),
    row.blockers.length>0&&p(t('Keeping this entry is blocked. ','No es posible conservar este elemento. ')+row.blockers.map(why).join(' · ')),
    field(t('Decision','Decisión'),choice),field(t('Reviewer label','Identificación del revisor'),actor),
    field(t('Reason','Motivo'),note),
    p(t('The label, time and note stay in the local file. This record is not a verified signature.',
      'La identificación, la hora y la nota quedan en el archivo local. El registro no es una firma verificada.'))
  ],()=>actions.append({op:'decide',actor:actor.value.trim(),at:new Date().toISOString(),
    choices:[{id:row.id,decision:choice.value,note:note.value.trim()}]},{select:row.id}));
}
