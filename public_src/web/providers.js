import { el, block, txt, heading, p, label, link, icon, t } from './common.js';

// Product roadmap only. No account, secret, billing, provider request or telemetry.
export function providerRoadmap() {
  const planned = t('Planned · not live', 'Previsto · todavía no activo');
  const models = [
    ['jev', 'Jev', t('The existing semantic evaluator. Its planned hosted pilot is budget-limited.', 'El evaluador semántico existente. Su piloto alojado previsto tendrá presupuesto limitado.')],
    ['openai', 'OpenAI', t('Choose a supported model and your own API key. Model capabilities will be validated independently.', 'Elige un modelo compatible y tu propia clave API. Sus capacidades se validarán de forma independiente.')],
    ['open', t('Open / self-hosted', 'Abierto / autoalojado'), t('Connect an approved inference gateway or run a supported local model; hardware and hosting affect latency.', 'Conecta un servicio de inferencia compatible o ejecuta un modelo local; el hardware y el alojamiento afectan a la latencia.')],
  ];
  const provider = el('select', {id:'roadmap-provider'}, ...models.map(([id,name])=>el('option',{value:id},name)));
  const details = el('p', {class:'roadmap-model-detail','aria-live':'polite'}, models[0][2]);
  provider.addEventListener('change',()=> { details.textContent=models.find(m=>m[0]===provider.value)[2]; });
  const count = el('input',{id:'roadmap-count',type:'range',min:1,max:100,value:20,step:1});
  const units = el('input',{id:'roadmap-units',type:'range',min:1,max:10,value:3,step:1});
  const countText = el('output',{for:'roadmap-count'},'20');
  const unitsText = el('output',{for:'roadmap-units'},'3');
  const results = el('output',{class:'roadmap-total',for:'roadmap-count roadmap-units','aria-live':'polite'},'60');
  function calculate(){ const n=Number(count.value),u=Number(units.value);countText.textContent=String(n);unitsText.textContent=String(u);results.textContent=String(n*u); }
  count.addEventListener('input',calculate); units.addEventListener('input',calculate);
  const field=(id,name,out,input)=>block('roadmap-field',el('label',{for:id},name,out),input);
  const plans = [
    [t('Explore','Explorar'),t('Local demo · available now','Demo local · disponible ya'),t('Run document comparisons on this device. No account, no external model, no credits.', 'Compara documentos en este dispositivo. Sin cuenta, modelo externo ni créditos.')],
    [t('Try','Probar'),t('One hosted review · proposed','Una revisión alojada · propuesta'),t('One bounded review per verified Google identity, subject to a global pilot budget. No card or automatic renewal.', 'Una revisión limitada por identidad verificada con Google y sujeta al presupuesto global del piloto. Sin tarjeta ni renovación automática.')],
    [t('Bring your key','Tu propia clave'),t('BYOK · proposed','BYOK · propuesta'),t('Select an enabled provider and model. Your provider invoices its inference; TraceDocs usage would be billed separately if applicable.', 'Escoge proveedor y modelo habilitados. Tu proveedor factura la inferencia; el uso de TraceDocs se facturaría aparte si corresponde.')],
    [t('Hosted credits','Créditos alojados'),t('Subscription + optional top-ups · proposed','Suscripción + recargas opcionales · propuesta'),t('Use included credits within a limit, then choose a larger plan or a capped prepaid pack. No surprise overage.', 'Utiliza los créditos incluidos hasta el límite; después elige un plan mayor o una recarga prepago limitada. Sin sobrecostes sorpresa.')],
  ];
  return el('section',{class:'wrap provider-roadmap',id:'providers'},
    block('roadmap-intro',block('roadmap-flag',icon('info',17),t('Product roadmap · interactive concept','Hoja de ruta del producto · concepto interactivo')),
      heading(2,t('Your evidence. Your model. Your budget.','Tu evidencia. Tu modelo. Tu presupuesto.')),
      p(t('TraceDocs is becoming an evidence layer for agent harnesses, not another chatbot. Keep exact source locations and reproducible receipts; choose who performs semantic evaluation.', 'TraceDocs evoluciona hacia una capa de evidencia para agentes, no otro chatbot. Conserva citas exactas y comprobantes reproducibles, y elige quién realiza la evaluación semántica.'))),
    block('roadmap-flow',...[[t('01 · Sources','01 · Fuentes'),t('Versioned documents','Documentos versionados')],[t('02 · TraceDocs','02 · TraceDocs'),t('Claims, evidence and citations','Afirmaciones, evidencia y citas')],[t('03 · Evaluator','03 · Evaluador'),t('Jev / other supported models','Jev / otros modelos compatibles')],[t('04 · Agent','04 · Agente'),t('Review signals + verifiable receipt','Alertas y comprobante verificable')]].map(([a,b])=>block('roadmap-step',txt(a,'roadmap-step-label'),el('strong',{},b)))),
    block('roadmap-plans',...plans.map(([name,state,description],i)=>block('roadmap-plan'+(i===0?' available':''),label(state),heading(3,name),p(description)))),
    block('roadmap-lab',block('roadmap-config',label(planned),heading(3,t('Model & connection','Modelo y conexión')),
      el('label',{for:'roadmap-provider',class:'roadmap-input-label'},t('Explore a provider','Explora un proveedor')),provider,details,
      block('roadmap-checks',p(icon('lock'),t('Keys stay server-side; never in an agent prompt, browser storage or receipt.','Las claves permanecen en el servidor; nunca en instrucciones del agente, almacenamiento del navegador ni comprobantes.')),
        p(icon('time'),t('Latency and cost depend on model, workload and provider; show them per run, not as a fixed promise.','Latencia y coste dependen del modelo, carga y proveedor; se mostrarán por ejecución, no como promesas fijas.')),
        p(icon('shield'),t('If a provider fails, stop or return incomplete. Never silently change models.','Si falla el proveedor, se detiene o devuelve una revisión incompleta. Sin cambios de modelo silenciosos.')))),
      block('roadmap-config roadmap-estimator',label(t('Usage simulator · illustrative','Simulador de uso · ilustrativo')),heading(3,t('Plan before spending','Planifica antes de gastar')),
        p(t('Try a hypothetical usage volume. These are sample units, not current prices, token limits or live provider rates.', 'Prueba un volumen de uso hipotético. Son unidades de ejemplo, no precios, límites de tokens ni tarifas vigentes.')),
        field('roadmap-count',t('Reviews in a month','Revisiones al mes'),countText,count),field('roadmap-units',t('Sample units per review','Unidades de ejemplo por revisión'),unitsText,units),
        block('roadmap-result',txt(t('Illustrative total','Total ilustrativo')),results,txt(t('units/month','unidades/mes'))),
        p(t('Real metering would reserve a maximum cost, settle verified usage and stop at the cap. Final pricing is not yet set.', 'La medición real reservaría un coste máximo, liquidaría uso verificado y se detendría en el límite. Precios por definir.')))),
    block('roadmap-agent',block('',label(planned),heading(3,t('Connect your agent harness','Conecta tu agente')),p(t('A scoped MCP/HTTP connector would let authorized agents compare evidence and retrieve receipts using your selected evaluator and usage limit. Google sign-in is planned for the web; agent authorization will be separate.', 'Un conector MCP/HTTP con permisos limitados permitirá a los agentes autorizados comparar evidencia y obtener comprobantes con tu evaluador y límite de uso. Se prevé iniciar sesión con Google en la web; la autorización del agente será independiente.'))),
      link('#agents','btn quiet',t('See existing developer tools','Ver herramientas actuales'),icon('arrow'))),
    block('roadmap-note',icon('info'),p(t('This concept is not a paid service. No registration, hosted inference, payments, credits or external document transmission are active in this preview. The current local rules can miss important changes: human review is still required.', 'Este concepto no es un servicio de pago. No hay registro, inferencia alojada, cobros, créditos ni envío externo de documentos activos en esta versión. Las reglas locales pueden omitir cambios importantes: sigue siendo necesaria la revisión humana.'))));
}
