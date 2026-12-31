import { el, block, txt, data, svg, logo, icon } from '../studio/ui.js';
export { el, block, txt, data, svg, logo, icon };
export const repo = 'https://github.com/Milothik/TraceDocs/tree/codex/tracedocs-next';
export const lang=()=>document.documentElement.lang;
export const t=(en,es)=>lang()==='es'?es:en;
export const studioURL=()=>new URL('../studio/index.html?lang='+lang(),import.meta.url).href;
export const heading=(level,...children)=>el('h'+level,{},...children);
export const p=(...children)=>el('p',{},...children);
export const label=value=>txt(value,'eyebrow');
export const btn=(css,fn,...children)=>el('button',{type:'button',class:css,onclick:fn},...children);
export const link=(href,css,...children)=>el('a',{href,class:css},...children);
export const outside=(href,css,...children)=>el('a',{href,class:css,rel:'noreferrer noopener',target:'_blank'},...children,icon('external',16));
export const alertText=(text)=>el('p',{class:'error',role:'alert'},text);
export const focus=node=>{node?.focus({preventScroll:true});};
export const announce=text=>{document.getElementById('announcement').textContent=text;};
let timer;
export function flash(text){
  announce(text);
  const target=document.getElementById('toasts');
  target.replaceChildren(block('toast',text));
  clearTimeout(timer);
  timer=setTimeout(()=>target.replaceChildren(),3400);
}
export function localNotice(){
  return block('local',icon('lock',15),t('Processed in this browser. No sign-up.','Procesamiento local. Sin registro.'));
}
export const category=(key)=>({
  INCOMPLETE:t('Incomplete','Incompleta'),CONFLICT:t('Conflict','Conflicto'),SCOPE:t('Missing condition','Falta una condición'),
  CONTEXT:t('Check context','Revisar contexto'),LOST:t('Support lost','Sin respaldo actual'),MOVED:t('Citation moved','Cita desplazada'),
  CITATION:t('Check citation','Revisar cita'),CHANGED:t('Evidence changed','Cambió la evidencia'),
  UNVERIFIED:t('Unverified','Sin verificar'),UNCHANGED:t('No change detected','Sin cambios detectados')
})[key];
export function explanation(key){
  return ({
    INCOMPLETE:t('Check the extraction, dates, coverage and instruction warnings before relying on this result.',
      'Comprueba la extracción, las fechas, la cobertura y las alertas de instrucciones antes de usar este resultado.'),
    CONFLICT:t('A current passage conflicts with the answer or leaves its meaning unclear. Reconcile the sources before reuse.',
      'Un fragmento actual contradice la respuesta o deja dudas. Contrasta las fuentes antes de usarla.'),
    SCOPE:t('The statement leaves out a condition or is supported only in part. Check where the rule applies.',
      'Falta una condición o el respaldo es parcial. Comprueba en qué casos se aplica la norma.'),
    CONTEXT:t('A nearby or related clause could limit this answer. Decide whether the exception applies.',
      'Una cláusula cercana o relacionada podría limitar la respuesta. Decide si la excepción es aplicable.'),
    LOST:t('The earlier version supported this statement. The local rules could not establish support in the current text.',
      'La versión anterior respaldaba la afirmación. Las reglas locales no encontraron respaldo en el texto actual.'),
    MOVED:t('The same quotation appears once at a different reference. Check the proposed citation before changing it.',
      'La misma cita aparece una vez en otra referencia. Comprueba la propuesta antes de modificarla.'),
    CITATION:t('The reference does not establish support. Inspect the fragment and choose a valid citation manually.',
      'La referencia no acredita el respaldo. Inspecciona el fragmento y elige una cita válida.'),
    CHANGED:t('The supporting passages changed. Verify their meaning and scope before reusing this answer.',
      'Han cambiado las fuentes de respaldo. Comprueba su significado y alcance antes de reutilizar esta respuesta.'),
    UNVERIFIED:t('The local rules could not verify this statement. Review the source and check that the claim is testable.',
      'Las reglas locales no verificaron esta afirmación. Revisa la fuente y si la afirmación se puede comprobar.'),
    UNCHANGED:t('The rules detected no change to the supporting text. Check the remaining edits for indirect effects.',
      'Las reglas no detectaron cambios en el texto de respaldo. Revisa el resto de las ediciones por si hay efectos indirectos.')
  })[key];
}
export const statusLabel=key=>({
  AMBIGUOUS:t('Ambiguous','Ambigua'),SUPPORTED:t('Supported','Con respaldo'),PARTIALLY_SUPPORTED:t('Partial support','Respaldo parcial'),
  CONTRADICTED:t('Contradicted','Contradicha'),INSUFFICIENT_EVIDENCE:t('Insufficient evidence','Evidencia insuficiente'),
  NOT_VERIFIABLE:t('Not verifiable','No verificable'),EVALUATION_INCOMPLETE:t('Incomplete evaluation','Evaluación incompleta'),
  SUPPORTS:t('Supports','Respalda'),CONTRADICTS:t('Contradicts','Contradice'),PARTIALLY_SUPPORTS:t('Partial support','Respaldo parcial'),
  QUALIFIES:t('Qualifies','Matiza'),VALID:t('Valid','Válida'),UNSUPPORTED:t('Unsupported','Sin respaldo'),
  MISSING:t('Missing','Ausente'),OUT_OF_SCOPE:t('Out of scope','Fuera de alcance'),NOT_EVALUATED:t('Not evaluated','Sin evaluar'),
  UNKNOWN:t('Unknown','Desconocida'),INACTIVE:t('Inactive','Inactiva'),CONFLICT:t('Conflict','Conflicto')
})[key]??key;
export const badge=key=>txt(category(key),'badge '+key);
export const arrow=(direction='arrow')=>icon(direction,17);
export function save(text,filename,mime='application/json'){
  const url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
  const anchor=el('a',{href:url,download:filename});
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
export function sheet(title,...content){
  const dialog=el('dialog',{'aria-labelledby':'dialog-title',class:'sheet'},
    block('sheet-head',el('h2',{id:'dialog-title'},title),el('button',{class:'icon-btn',type:'button',
      'aria-label':t('Close','Cerrar'),onclick:()=>dialog.close()},icon('close'))),...content);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
