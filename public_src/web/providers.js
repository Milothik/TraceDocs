import { el, block, txt, heading, p, label, link, icon, t } from './common.js';

// Per-tab, non-sensitive UI preferences. They survive a re-render, never a reload.
const selection={provider:'jev',count:20,units:3};

function measuredExample(sample){
  const readout=block('sample-readout',t('Checking the example…','Revisando el ejemplo…'));
  readout.setAttribute('aria-busy','true');
  sample.then(({items,before,after})=>{
    if(!readout.isConnected)return;
    const evaluated=before.coverage.evaluated+after.coverage.evaluated;
    const total=before.coverage.total+after.coverage.total;
    const fields=[
      [items.length,t('Statements','Afirmaciones')],
      [evaluated+' / '+total,t('Pairs checked','Pares revisados')],
      [before.calls+after.calls,t('Local evaluations','Evaluaciones locales')],
      [before.reused+after.reused,t('Reused results','Resultados reutilizados')]
    ];
    readout.replaceChildren(el('dl',{},fields.map(([n,name])=>
      block('',el('dt',{},name),el('dd',{},n)))),
      p(t('Each pair links a statement and a passage. Reuse avoids repeating a local evaluation. Coverage counts the work done. A reviewer still checks the meaning.',
        'Cada par une una afirmación y un fragmento. La reutilización evita repetir una evaluación local. La cobertura mide el trabajo realizado. Una persona debe comprobar el significado.')));
  }).catch(()=>{
    readout.replaceChildren(p(t('The example could not run here. Try a current browser over HTTPS or localhost.',
      'El ejemplo no se pudo ejecutar. Prueba un navegador actualizado con HTTPS o localhost.')));
  }).finally(()=>readout.setAttribute('aria-busy','false'));
  return block('roadmap-measured',
    block('',label(t('Measured in this tab','Medido en esta pestaña')),
      heading(3,t('One local review','Una revisión local')),
      link('#demo','text-btn',t('Inspect the example','Inspeccionar el ejemplo'),icon('arrow'))),readout);
}

function modelExplorer(){
  const models=[
    ['jev','Jev',t('Classic already offers Jev. A future hosted review would cap calls before sending any passage.',
      'Jev está disponible en Classic. Una futura revisión alojada limitaría las llamadas antes de enviar fragmentos.')],
    ['openai','OpenAI',t('Proposed API option. A model would need to pass quote, format and language tests first. Its input and output tokens would be metered separately.',
      'Opción de API propuesta. El modelo tendría que superar pruebas de citas, formato e idioma. Los tokens de entrada y salida se medirían por separado.')],
    ['open',t('Open / self-hosted','Abierto / autoalojado'),
      t('An approved gateway could run a model on your infrastructure. The operator would set the model, capacity and data retention rules.',
        'Un servicio aprobado podría ejecutar un modelo en tu infraestructura. El operador fijaría el modelo, la capacidad y la política de conservación.')],
  ];
  const provider=el('select',{id:'roadmap-provider','aria-describedby':'roadmap-description'},
    models.map(([id,name])=>el('option',{value:id,selected:id===selection.provider},name)));
  const details=el('p',{class:'roadmap-model-detail',id:'roadmap-description','aria-live':'polite'});
  function describe(){
    const model=models.find(([id])=>id===provider.value)??models[0];
    selection.provider=model[0];
    details.textContent=model[2];
  }
  describe();
  provider.addEventListener('change',describe);
  return block('roadmap-config',label(t('Proposal · preview only','Propuesta · vista previa')),
    heading(3,t('Who evaluates the text?','¿Quién evalúa el texto?')),
    el('label',{for:'roadmap-provider',class:'roadmap-input-label'},t('Explore a provider','Explora un proveedor')),
    provider,details,
    block('roadmap-checks',
      p(icon('lock'),t('No keys or documents are sent by this selector.','Este selector no envía claves ni documentos.')),
      p(icon('time'),t('Before each hosted run you would see the recipient, the data shared and a spending limit.',
        'Antes de cada ejecución alojada verías el destinatario, los datos compartidos y el límite de gasto.')),
      p(icon('shield'),t('If the selected model fails, the review must show what is incomplete. No automatic provider switch.',
        'Si el modelo elegido falla, la revisión debe indicar qué queda pendiente. Sin cambio automático de proveedor.'))));
}

function simulator(){
  const result=el('output',{class:'roadmap-total',for:'roadmap-count roadmap-units','aria-live':'polite'});
  const show=()=>{result.value=String(selection.count*selection.units);};
  function field(key,name,max){
    const id='roadmap-'+key;
    const input=el('input',{id,type:'range',min:1,max,value:selection[key],step:1});
    const number=txt(String(selection[key]),'range-number');
    number.setAttribute('aria-hidden','true');
    input.addEventListener('input',()=>{
      selection[key]=input.valueAsNumber;
      number.textContent=input.value;
      show();
    });
    return block('roadmap-field',block('range-caption',el('label',{for:id},name),number),input);
  }
  show();
  return block('roadmap-config roadmap-estimator',
    label(t('Usage simulator · illustrative','Simulador de uso · ilustrativo')),
    heading(3,t('Model a monthly limit','Simula un límite mensual')),
    p(t('Adjust two example values. Units are hypothetical and independent of your provider selection. Pricing has yet to be set.',
      'Ajusta dos valores de ejemplo. Las unidades son hipotéticas e independientes del proveedor elegido. Los precios están por definir.')),
    field('count',t('Reviews in a month','Revisiones al mes'),100),
    field('units',t('Sample units per review','Unidades de ejemplo por revisión'),10),
    block('roadmap-result',txt(t('Illustrative total','Total ilustrativo')),result,txt(t('units/month','unidades/mes'))),
    p(t('A hosted service would reserve a maximum, reconcile actual usage and stop at the cap.',
      'El servicio alojado reservaría un máximo, comprobaría el consumo real y se detendría al alcanzar el límite.')));
}

function accessPlans(){
  const plans=[
    [t('Local review','Revisión local'),t('Available now','Disponible ahora'),
      t('Compare documents on this device. No account, external model or credits.',
        'Compara documentos en este dispositivo. Sin cuenta, modelo externo ni créditos.')],
    [t('Trial','Prueba'),t('Proposed · one review','Propuesta · una revisión'),
      t('One limited hosted review per verified Google identity, subject to a shared pilot budget. No card or renewal.',
        'Una revisión alojada limitada por identidad verificada con Google y sujeta al presupuesto del piloto. Sin tarjeta ni renovación.')],
    [t('Your own key','Tu propia clave'),t('Proposed · BYOK','Propuesta · BYOK'),
      t('Choose a supported model. Your provider would bill inference directly. Any TraceDocs fees would be separate.',
        'Elige un modelo compatible. El proveedor facturaría la inferencia. Cualquier coste de TraceDocs iría aparte.')],
    [t('Hosted credits','Créditos alojados'),t('Proposed · subscription','Propuesta · suscripción'),
      t('Use a fixed allowance, then stop or choose a prepaid top-up. No automatic overage.',
        'Usa una cuota fija y decide si quieres una recarga de prepago. Sin sobrecostes automáticos.')],
  ];
  return block('roadmap-plans',plans.map(([name,state,description],i)=>
    block('roadmap-plan'+(i===0?' available':''),label(state),heading(3,name),p(description))));
}

export function providerRoadmap(sample){
  return el('section',{class:'wrap provider-roadmap',id:'providers','aria-labelledby':'models-title'},
    block('roadmap-intro',
      block('roadmap-flag',icon('info',17),t('Models & plans · roadmap','Modelos y planes · hoja de ruta')),
      el('h2',{id:'models-title'},t('Your evidence. Your model. Your budget.','Tu evidencia. Tu modelo. Tu presupuesto.')),
      p(t('Today the review runs locally. We’re exploring optional evaluators for agents. TraceDocs would still check the quoted text and its location against the document.',
        'Hoy la revisión se ejecuta en tu dispositivo. Estudiamos evaluadores opcionales para agentes. TraceDocs seguiría comprobando el texto citado y su ubicación en el documento.'))),
    measuredExample(sample),accessPlans(),block('roadmap-lab',modelExplorer(),simulator()),
    block('roadmap-agent',block('',label(t('For agent developers','Para desarrolladores de agentes')),
      heading(3,t('Connect your agent','Conecta tu agente')),
      p(t('Run the open-source MCP server locally today. A future hosted connector would require its own agent permissions and spending limits, separate from Google sign-in.',
        'Ya puedes ejecutar el servidor MCP de código abierto en local. Un futuro conector alojado requeriría permisos y límites de gasto por agente, independientes del acceso con Google.'))),
      link('#agents','btn quiet',t('See developer tools','Ver herramientas'),icon('arrow'))),
    block('roadmap-note',icon('info'),
      p(t('This preview has no registration, hosted inference, credit balance or checkout. Local rules can miss important changes. Human review is required.',
        'Esta vista previa no incluye registro, inferencia alojada, saldo de créditos ni pagos. Las reglas locales pueden omitir cambios importantes. Hace falta revisión humana.'))));
}
