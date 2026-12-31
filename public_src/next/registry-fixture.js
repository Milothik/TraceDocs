// A fictional history. Decisions are simulated training inputs, never the
// user's signature or an approval. Review status and cascades are computed.
export function chain(locale='en'){
  const es=locale==='es';
  const lines=es?[
    'Los inspectores revisan 12 piezas por lote.',
    'Adjuntar la lista de control al expediente.',
    'Calidad revisa el expediente completo.',
    'El equipo envía el expediente a calidad.',
    'El almacén archiva el albarán.'
  ]:[
    'Inspectors check 12 parts per batch.',
    'Attach the checklist to the release packet.',
    'Quality reviews the complete packet.',
    'The team sends the packet to quality.',
    'The warehouse files the delivery note.'
  ];
  const ids=['SOP-17','WI-04','QA-08','FAQ-02','WH-03'];
  const documents=lines.map((text,i)=>({id:ids[i],name:ids[i]+' · A',text}));
  const kinds=['requirement','instruction','decision','answer','instruction'];
  const labels=['SPEC-17','CL-04','DEC-08','BOT-02','LOG-03'];
  const entries=lines.map((statement,i)=>({id:labels[i],kind:kinds[i],statement,
    citations:[ids[i]+':1'],dependsOn:i>0&&i<4?[labels[i-1]]:[]}));
  const start={op:'start',asOf:'2026-03-01',name:es?'Ejemplo ficticio · Recepción':'Fictional example · Incoming goods',documents,entries};
  const decision={op:'decide',actor:es?'Revisor ficticio':'Fictional reviewer',at:'2026-03-02T12:00:00.000Z',
    choices:entries.map(({id})=>({id,decision:'retain',note:es?'Simulación de la revisión inicial.':'Simulated baseline review.'}))};
  const revise={op:'revise',asOf:'2026-09-01',documents:[{id:'SOP-17',name:'SOP-17 · B',text:lines[0].replace('12','20')}]};
  return {start,decision,revise};
}
