// Both examples are synthetic inputs. Every visible status is computed locally.
export function example(lang='en') {
  const es=lang==='es';
  const lines=es ? [
    '# Datos del cliente',
    'Conservamos los registros de auditoría durante 90 días.',
    '# Reembolsos',
    'Los clientes pueden solicitar un reembolso en un plazo de 14 días.',
    '# Exportaciones',
    'Los enlaces de descarga caducan en 24 horas.',
    'Las exportaciones se cifran en reposo.',
    '# Copias de seguridad',
    'Guardamos las copias de seguridad en Irlanda.',
    'Eliminamos las copias de seguridad después de 60 días.'
  ] : [
    '# Customer data',
    'We keep audit logs for 90 days.',
    '# Refunds',
    'Customers can request a refund within 14 days.',
    '# Data exports',
    'Download links expire in 24 hours.',
    'Exports are encrypted at rest.',
    '# Backups',
    'We store backups in Ireland.',
    'We delete backups after 60 days.'
  ];
  const revised=[...lines];
  revised[1]=lines[1].replace('90','30');
  revised.splice(8,2,lines[9].slice(0,-1)+(es?' salvo si hay una retención legal.':' unless a legal hold applies.'));
  revised.splice(4,0,es?'Las suscripciones anuales están excluidas de la política de reembolsos.':
      'Annual subscriptions are excluded from the refund policy.');
  const document=(name,rows)=>({name,text:rows.join('\n')});
  return {
    before:document(es?'Política de servicio v1.md':'Service policy v1.md',lines),
    after:document(es?'Política de servicio v2.md':'Service policy v2.md',revised),
    beforeDate:'2026-09-01',afterDate:'2026-12-01',
    claims:[1,3,5,8,9,6].map(index=>lines[index]+(index<6?' [policy:'+(index+1)+']':''))
  };
}
