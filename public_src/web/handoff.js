import { el, block, txt, data, icon, btn, p, sheet, t, focus, label, alertText } from './common.js';
import { matchQueue } from '../next/queue.js';
import { decisionName } from './export.js';

const maxBytes=64*1024;
async function readQueue(file,report){
  if(!file?.size || file.size>maxBytes)throw new Error('Queue size');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  return matchQueue(report,JSON.parse(text));
}

// The second review is an unverified opinion. Only the local human can make
// a decision. A comparison is temporary and never enters any export.
export function compareQueue(s,{rerender}){
  const {report}=s.result;
  const content=block('sheet-body');
  const dialog=sheet(t('Compare decisions','Comparar decisiones'),content);
  dialog.classList.add('handoff');
  let revision=0;
  let differencesOnly=false;
  function openAnswer(index){
    dialog.close();
    s.filter='all';
    s.tab='answers';
    s.row=index;
    rerender('#statement-title');
    s.root.querySelector('.detail')?.scrollIntoView({block:'start'});
  }
  function show({error=false,move=false}={}){
    const comparison=s.incoming;
    const input=el('input',{type:'file',accept:'.json,application/json',hidden:true,'aria-hidden':'true'});
    const pick=btn('btn quiet handoff-open',()=>input.click(),icon('upload',16),
      comparison?t('Choose another queue','Elegir otra cola'):t('Open decision queue','Abrir cola de decisiones'));
    const forget=btn('text-btn handoff-clear',()=>{
      revision++;
      s.incoming=null;
      differencesOnly=false;
      rerender('.compare-queue');
      show({move:true});
    },icon('clear',16),t('Clear comparison','Quitar comparación'));
    input.addEventListener('change',async()=>{
      const file=input.files[0];
      if(!file)return;
      input.value='';
      const attempt=++revision;
      pick.disabled=true;
      pick.textContent=t('Checking…','Comprobando…');
      const current=()=>dialog.open&&attempt===revision&&s.result?.report===report;
      try{
        const verified=await readQueue(file,report);
        if(!current())return;
        differencesOnly=false;
        s.incoming=verified;
        rerender();
        show({move:true});
      }catch{if(current())show({error:true,move:true});}
    });
    const children=[
      p(t('Compare your decisions with a queue exported from this exact review. Select Export → Decision queue to share yours.',
        'Compara tus decisiones con una cola exportada de esta misma revisión. Para compartir la tuya, selecciona Exportar → Cola de decisiones.')),
      block('handoff-source',label(t('Review ID','ID de revisión')),el('code',{},report.reviewId)),
      block('handoff-actions',pick,input,comparison&&forget)
    ];
    if(error){
      const warning=alertText(t('Queue not loaded. Choose an unchanged decision queue for these exact sources, answers, dates and rules (up to 64 KiB).',
        'No se ha cargado la cola. Elige una cola sin cambios con estas mismas fuentes, respuestas, fechas y reglas (hasta 64 KiB).')+
        (comparison?t(' The previous comparison remains visible.',' Se mantiene la comparación anterior.'):''));
      warning.tabIndex=-1;
      children.push(warning);
    }
    if(comparison){
      const rows=comparison.rows.map(({decision},i)=>({
        i,mine:s.notes[i].decision,theirs:decision,diff:decision!==s.notes[i].decision
      }));
      const different=rows.filter(r=>r.diff);
      const n=different.length;
      const summary=el('h3',{class:'handoff-count',tabindex:'-1'},
        n===0?t('All decisions match','Todas las decisiones coinciden'):
        n===1?t('One decision differs','Una decisión diferente'):
        n+t(' decisions differ',' decisiones diferentes'));
      const filter=el('input',{type:'checkbox',onchange:()=>{differencesOnly=filter.checked;show();focus(content.querySelector('input[type=checkbox]'));}});
      filter.checked=differencesOnly;
      const shown=differencesOnly?different:rows;
      children.push(block('handoff-head',summary,
          el('label',{},filter,t('Differences only','Solo diferencias'))),
        p(t('The review ID, rows and checksum match. The reviewer’s identity is unknown. This file never changes your decisions or notes.',
          'Coinciden el ID de revisión, las filas y la suma de comprobación. Se desconoce la identidad del revisor. Este archivo no cambia tus decisiones ni tus notas.')),
        block('handoff-list',shown.map(({i,mine,theirs,diff})=>
          btn('handoff-row'+(diff?' differs':''),()=>openAnswer(i),
            txt(String(i+1).padStart(2,'0'),'num'),data(report.items[i].text,'handoff-claim'),
            block('handoff-pair',txt(t('Yours','Tu decisión')),el('strong',{},decisionName(mine))),
            block('handoff-pair',txt(t('Other queue','Otra cola')),el('strong',{},decisionName(theirs))),
            icon('external',16)))));
    }else{
      children.push(p(t('The file is checked on this device. A queue contains decision labels and identifiers. Keep it private. Comparisons disappear on reload or when you run a new review.',
        'El archivo se comprueba en este dispositivo. La cola contiene decisiones e identificadores. Mantenla en privado. La comparación se descarta al recargar o iniciar otra revisión.')));
    }
    content.replaceChildren(...children);
    if(move){
      const target=content.querySelector('.error,.handoff-count')??pick;
      focus(target);
      target.scrollIntoView({block:'center'});
    }
  }
  dialog.addEventListener('close',()=>{
    if(s.root?.isConnected&&document.activeElement===document.body)focus(s.root.querySelector('.compare-queue'));
  },{once:true});
  show();
}
