import { el, block, logo, icon, txt, link, btn, arrow, outside, repo, studioURL, t, lang, focus, alertText, flash } from './common.js';
import { home } from './home.js';
const app=document.getElementById('app');
const requested=new URL(location.href).searchParams.get('lang');
document.documentElement.lang=requested==='es'?'es':'en';
let space,registry,transfer;
function trackReview(input,reviewId,pdf,name){
  if(registry?.isChecking()){
    flash(t('Wait for the register to finish checking.','Espera a que termine la comprobación del registro.'));
    return;
  }
  transfer={input,reviewId,pdf,name};
  location.hash='register';
}
let navID=0;
function selectLanguage(value){
  if(lang()===value)return;
  document.documentElement.lang=value;
  const url=new URL(location.href);
  url.searchParams.set('lang',value);
  if(location.protocol!=='file:')history.replaceState(null,'',url);
  render(true);
}
function header(work){
  const skip=el('a',{href:'#content',class:'skip',onclick:e=>{
    e.preventDefault();
    focus(document.getElementById('content'));
  }},t('Skip to content','Saltar al contenido'));
  const langs=el('div',{class:'languages',role:'group','aria-label':t('Language','Idioma')},
    ...['en','es'].map(code=>el('button',{type:'button',lang:code,'aria-label':code==='es'?'ES · Español':'EN · English',
      'aria-pressed':String(code===lang()),onclick:()=>selectLanguage(code)},code.toUpperCase())));
  const nav=el('nav',{class:'links',id:'nav','aria-label':t('Main navigation','Navegación principal')},
    work?link('#home','',t('Home','Inicio')):link('#how','',t('How it works','Cómo funciona')),
    work?outside(studioURL(),'',t('Evidence Studio','Estudio de evidencias')):link('#agents','',t('For agents','Para agentes')),
    work&&link('#register','',t('Dependencies','Dependencias')),
    !work&&link('#providers','',t('Models & plans','Modelos y planes')),
    outside(repo,'','GitHub'),!work&&link('#review','small-link',t('Open workspace','Abrir espacio de trabajo')));
  const menu=el('button',{type:'button',class:'menu','aria-label':t('Menu','Menú'),'aria-expanded':'false',
    'aria-controls':'nav',onclick:()=>toggle(!nav.classList.contains('open'))},icon('menu',22));
  function toggle(open){
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.replaceChildren(icon(open?'close':'menu',22));
    if(open)nav.querySelector('a').focus();
  }
  nav.addEventListener('click',()=>toggle(false));
  const top=el('header',{class:work?'working':''},
    block('navbar wrap',link('#home','brand',logo(),txt('TraceDocs')),
      nav,block('nav-end',langs,!work&&link('#review','btn dark nav-cta',t('Open workspace','Abrir espacio'),arrow('external'))),menu));
  top.addEventListener('keydown',e=>{if(e.key==='Escape'){toggle(false);menu.focus();}});
  top.addEventListener('focusout',e=>{if(!top.contains(e.relatedTarget))toggle(false);});
  return [skip,top];
}
async function render(keep=false){
  const action=++navID;
  const page=location.hash.slice(1);
  const review=page==='register'?transfer:null;
  transfer=null;
  const work=['review','demo','sop','register'].includes(page);
  document.title=page==='register'?t('Dependency register · TraceDocs','Registro de dependencias · TraceDocs'):
    work?t('Document review · TraceDocs','Revisión documental · TraceDocs'):
    t('TraceDocs · Trace the impact of a revision','TraceDocs · Sigue el impacto de una revisión');
  document.body.classList.toggle('app-view',work);
  document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
  app.replaceChildren(...header(work));
  if(!work)app.append(home());
  else {
    const loading=el('main',{class:'wrap boot',role:'status'},t('Opening workspace…','Abriendo espacio de trabajo…'));
    app.append(loading);
    try{
      if(page==='register')registry??=await import('./register.js');
      else space??=await import('./workspace.js');
      if(navID!==action)return;
      loading.replaceWith(page==='register'?registry.openDesk(review):space.workspace(page,trackReview));
    }catch(error){
      if(navID!==action)return;
      loading.replaceChildren(alertText(t('The workspace could not load. Check the connection and reload.',
        'No se pudo cargar el espacio. Comprueba la conexión y vuelve a cargar.')));
    }
  }
  if(keep){
    focus(document.querySelector('.languages [aria-pressed="true"]'));
  }else if(!work&&['how','agents','providers'].includes(page)){
    const section=document.getElementById(page);
    section.setAttribute('tabindex','-1');
    focus(section);
    section.scrollIntoView();
  }else{
    window.scrollTo(0,0);
    if(navID>1)focus(document.getElementById('content'));
  }
}
window.addEventListener('hashchange',()=>render());
window.addEventListener('beforeunload',event=>{
  if(space?.hasUnsavedChanges()||registry?.hasUnsavedChanges()){
    event.preventDefault();
    event.returnValue='';
  }
});
render();
