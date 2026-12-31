import { el, block, txt, svg, icon, p, heading, label, btn, link, arrow, outside, localNotice,
  studioURL, repo, t, lang, badge, explanation, flash } from './common.js';
import { example } from './example.js';
import { providerRoadmap } from './providers.js';
import { reviewPolicyChange } from '../next/impact.js';

// The standalone site and the portable ZIP do not include Classic's server.
// Only an explicit click opens the separate Jev installation.
const classicURL=location.protocol==='file:' || document.documentElement.hasAttribute('data-static')
  ? 'https://noirway.nite.black/TraceDocs/classic.html' : './classic.html';
function classicLink(){
  return outside(classicURL,'classic-link',classicURL.startsWith('https:')
    ?t('Classic Jev online','Jev clásico en línea'):t('Classic Jev','Jev clásico'));
}
let topic=0;

function contours(){
  const wave=svg('svg',{viewBox:'0 0 740 600',class:'contours',fill:'none','aria-hidden':'true'},
    svg('defs',{},svg('linearGradient',{id:'line-ink',x1:'0%',x2:'100%',y1:'0%',y2:'0%'},
      [[0,0],[.12,.4],[.42,.85],[.82,.9],[1,0]].map(([offset,opacity])=>
        svg('stop',{offset,'stop-color':'#8582e1','stop-opacity':opacity})))));
  for(let i=0;i<56;i++){
    const d='M-10 '+(318+i*2.35)+' C 110 '+(320+i*4.7)+' 133 '+(2+i*4.9)+' 296 '+(111+i*4.1)+
      ' S 486 '+(514-i*.65)+' 605 '+(343-i*2.7)+' S 764 '+(192-i*.95)+' 832 '+(284-i*1.45);
    wave.append(svg('path',{d,stroke:'url(#line-ink)','stroke-width':.85}));
  }
  return wave;
}
function paper(current){
  const title=t('Batch inspection','Inspección de lotes');
  const old=t('Earlier revision','Revisión anterior'), now=t('Current revision','Revisión actual');
  const number=current?'20':'12';
  return block('paper '+(current?'front':'back'),
    block('paper-top',block('mini-logo',icon('source',17),current?now:old),txt(current?'V.02':'V.01','sheet-tag')),
    block('paper-body',txt('SOP-17','folio'),heading(3,title),
      p(t('Inspect ','Revisar '),el(current?'ins':'del',{},number+t(' parts',' piezas')),t(' per batch.',' por lote.')),
      block('lines',txt(''),txt(''),txt(''))));
}

function illustration(){
  return el('div',{class:'engraving','aria-hidden':'true'},contours(),
    block('folio-stack',paper(false),paper(true),
      svg('svg',{class:'route',viewBox:'0 0 550 460',fill:'none'},
        svg('path',{d:'M 73 175 C 5 188 38 339 115 344 L 206 354',stroke:'#5450c1','stroke-width':1.7,'stroke-dasharray':'4 5'}),
        [73,206].map((x,i)=>svg('circle',{cx:x,cy:i?354:175,r:6,fill:'#625ade',stroke:'white','stroke-width':2}))),
      block('stamp',block('stamp-icon',icon('alert',20)),t('Checklist needs review','Revisar lista de control'))));
}
function hero(){
  return el('section',{class:'wrap hero'},
    block('hero-copy',
      block('kicker',icon('layers',18),t('Document control · Quality','Control documental · Calidad')),
      el('h1',{},txt(t('New revision.','Nueva revisión.')),el('em',{},t('What changes?','¿Qué cambia?'))),
      p(t('Compare two procedures against the instructions your team follows. See the original passages and record what needs to change.',
        'Compara dos revisiones con las instrucciones de tu equipo. Consulta los fragmentos originales y registra qué debe cambiar.')),
      block('actions',link('#sop','btn primary',t('Review a procedure','Revisar procedimiento'),arrow()),
        link('#review','btn quiet',icon('upload',17),t('Use my documents','Usar mis documentos'))),
      localNotice(),block('hero-links',
        link('#register','register-link',icon('graph',18),t('Trace dependencies','Ver dependencias'),arrow()),
        link('#demo','',t('Try a policy example','Probar una política'),arrow()),
        link('#providers','',t('Explore models & plans','Explorar modelos y planes'),arrow()),
        classicLink())),illustration());
}
function demoPreview(sample){
  const place=el('div',{class:'live-preview','aria-busy':'true'},p(t('Checking the sample…','Revisando el ejemplo…')));
  const topics=[t('Retention period','Plazo de conservación'),t('Refund eligibility','Condiciones de reembolso'),
    t('Download links','Enlaces de descarga')];
  sample.then(report=>{
    if(!place.isConnected)return;
    const shelf=block('switches');
    const finding=el('div',{class:'preview-result','aria-live':'polite'});
    function draw(index){
      topic=index;
      const row=report.items[index];
      Array.from(shelf.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      const e=row.after.context[0]??row.after.evidence[0];
      finding.replaceChildren(
        block('pair',
          block('mini-quote',label(t('Agent answer','Respuesta del agente')),el('blockquote',{},row.text),txt('['+row.before.citations[0].reference+']','cite')),
          block('mini-quote',label(t('Current policy','Política actual')),el('blockquote',{},e.quote),txt('['+e.fragmentId+']','cite'))),
        block('preview-reason',badge(row.category),p(explanation(row.category))));
    }
    topics.forEach((topic,i)=>shelf.append(btn('switch',()=>draw(i),txt('0'+(i+1),'num'),txt(topic),arrow('next'))));
    place.replaceChildren(shelf,finding);
    draw(topic);
    place.setAttribute('aria-busy','false');
  }).catch(()=>{
    place.removeAttribute('aria-busy');
    place.replaceChildren(p(t('Use HTTPS or localhost in a current browser to run local reviews.',
      'Usa HTTPS o localhost en un navegador actualizado para revisar documentos.')));
  });
  return el('section',{class:'wrap walkthrough',id:'how'},
    block('section-title',block('',label(t('Interactive example','Ejemplo interactivo')),
      heading(2,t('Follow an answer back to its source.','Sigue una respuesta hasta su origen.'))),
      link('#demo','text-btn',t('Review all six answers','Revisar las seis respuestas'),arrow())),
    place,
    block('fineprint',icon('info',15),t('Fictional policy, evaluated here with local rules. A person decides what to change.',
      'Política ficticia evaluada aquí con reglas locales. Una persona decide qué cambiar.')));
}

function agents(){
  const command='node scripts/tracedocs.mjs impact \\\n  < examples/policy-change-'+lang()+'.json > review.json';
  const copy=btn('copy',async()=>{
    try{await navigator.clipboard.writeText(command);flash(t('Command copied','Comando copiado'));}
    catch{flash(t('Select the command and copy it manually.','Selecciona el comando y cópialo manualmente.'));}
  },icon('copy',16),t('Copy','Copiar'));
  return el('section',{class:'ink',id:'agents'},block('wrap dev',
    block('intro',label(t('For developers','Para desarrolladores')),heading(2,t('Give agents a way to show their work.','Que tus agentes puedan explicar sus respuestas.')),
      p(t('Run a local review from the command line or connect an MCP client. Get exact quotes, version IDs and coverage in JSON.',
        'Ejecuta una revisión local desde la terminal o conecta un cliente MCP. Obtén citas textuales, versiones y cobertura en JSON.')),
      outside(repo+'/docs/policy-review.md','text-btn',t('Read the integration guide','Ver la guía de integración'))),
    block('terminal',block('term-top',txt(t('Local CLI · Node.js 24','CLI local · Node.js 24')),copy),
      el('pre',{},el('code',{},command)),block('terminal-foot',icon('source',16),t('From the repository root','Desde la raíz del repositorio'),
        outside(repo,'',t('Get the code','Ver código'))))));
}

function questions(){
  const entries=[
    [t('Do my documents leave my browser?','¿Salen los documentos de mi navegador?'),
      t('The review runs in this tab with local rules. This page loads its code and fonts from the site. It has no analytics, sign-in or model requests. Downloads can contain sensitive passages. Keep them private.',
        'La revisión se ejecuta en esta pestaña con reglas locales. La página carga el código y las fuentes desde el sitio. No usa analítica, registro ni llamadas a modelos. Protege las descargas, que pueden incluir texto sensible.')],
    [t('What can the rules miss?','¿Qué pueden pasar por alto las reglas?'),
      t('Indirect restrictions, paraphrases, footnotes and complex layouts can escape detection. Signals can also be false alarms. Check the original text, including edits that do not appear in a finding. No answer is approved automatically.',
        'Pueden pasar por alto restricciones indirectas, paráfrasis, notas al pie y formatos complejos. También hay falsas alarmas. Revisa el original, incluidos los cambios sin alertas. Ninguna respuesta se aprueba automáticamente.')],
    [t('Which files can I review?','¿Qué archivos puedo revisar?'),
      t('Paste text or open TXT, Markdown, DOCX body text or a PDF with a text layer. Scans need OCR first. Supply up to 100 statements, one per line. Each version is limited to 20,000 statement and fragment pairs.',
        'Pega texto o abre TXT, Markdown, el cuerpo de un DOCX o un PDF con capa de texto. Los escaneos requieren OCR previo. Admite hasta 100 afirmaciones, una por línea, y 20 000 pares de afirmación y fragmento por versión.')],
    [t('Can I check one answer against several documents?','¿Puedo contrastar una respuesta con varios documentos?'),
      [t('Open the evidence studio to inspect claims, compare sources and explore the evidence graph. ',
        'Abre el estudio de evidencias para revisar afirmaciones, comparar fuentes y explorar el grafo. '),
        outside(studioURL(),'text-btn',t('Open Evidence Studio','Abrir el estudio'))]]
  ];
  return el('section',{class:'wrap questions'},heading(2,t('Before you start','Antes de empezar')),
    block('',entries.map(([question,answer])=>el('details',{},el('summary',{},question,icon('plus',18)),p(answer)))));
}
export function home(){
  const sample=reviewPolicyChange(example(lang()));
  return el('main',{id:'content',tabindex:'-1'},hero(),demoPreview(sample),providerRoadmap(sample),agents(),questions(),
    el('footer',{class:'wrap footer'},txt('TraceDocs'),link('#review','',t('Workspace','Espacio de trabajo')),
      outside(studioURL(),'',t('Evidence Studio','Estudio de evidencias')),
      link('#providers','',t('Models & plans','Modelos y planes')),classicLink(),
      outside(repo+'/SECURITY.md','',t('Security','Seguridad')),outside(repo,'','GitHub'),link('#home','',t('Back to top ↑','Volver arriba ↑'))));
}
