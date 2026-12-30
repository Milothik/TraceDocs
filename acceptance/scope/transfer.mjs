import {doc,expand} from './cases.mjs';
// Freeze separately. Do not run during development.
export const transfer=expand([
  ['witness','en','One inspector can close the deviation.',[
    ['co-sign','review','~\nA witness must now sign as well.','policy:2'],
    ['desk','review','~\nThe closure desk can no longer issue releases.','policy:2'],
    ['book','keep','~\nThe reference book must stay on the shelf.',null]
  ]],
  ['etalon','es','Se autoriza el uso del patrón interno.',[
    ['visado','review','~\nSu empleo queda condicionado al visado del auditor.','policy:2'],
    ['valor','review','~\nSolamente tras la validación externa.','policy:2'],
    ['inventario','keep','~\n# Inventario\nSe exige autorización para retirar estanterías.',null]
  ]],
  ['reprint','en','Staff can reprint release certificates.',[
    ['constraint','review','~\nRequires a signed request.','policy:2'],
    ['missing','review','~\nThe certificate printer is out of service.','policy:2'],
    ['context','keep','~\nThe vending machine is out of service.',null],
    ['reorder','move','General terms\n~','policy:2']
  ]],
  ['contadores','es','Leer el contador al cierre.',[
    ['adicional','review','~ Repetir después de cada reinicio.','policy:1'],
    ['separado','review','~\nRepetir tras una alarma.','policy:2'],
    ['editorial','keep','~ Edición de bolsillo.',null]
  ]],
  ['recover','en','Archives may be restored from tape.',[
    ['prerequisite','review','~\n\nPrior approval from the records officer is necessary.','policy:2'],
    ['adjacent','keep','~\nPrior approval is required for international travel.',null],
    ['suspension','review','~','emergency:1',[doc('Tape restoration has been suspended.','emergency')]]
  ]],
  ['mezcla','es','Se permite ajustar el tono.',[
    ['aprobacion','review','~','MT-66:1',[doc('Únicamente con autorización del laboratorio.','MT-66')]],
    ['otro','keep','~',null,[doc('El convenio de limpieza prevalece para la zona común.','LG-01')]],
    ['caduca','keep','~',null,[doc('Se prohíbe ajustar el tono.','MT-66',{validTo:'2026-06-01'})]]
  ],'# Ajustes conforme a MT-66'],
  ['waste','en','Return empty drums to the vendor.',[
    ['exception','review','~\nAdministrative reference W8.\n* Excluding containers with broken seals.','policy:3'],
    ['override','review','~','order:1',[doc('An emergency directive supersedes all prior instructions.','order')]],
    ['note','keep','~\nAdministrative reference W8.\n* Delivery drivers must wear helmets.',null]
  ]],
  ['vales','es','Se admiten vales digitales.',[
    ['barrera','review','~\nEl lector ha dejado de funcionar.','policy:2'],
    ['identificacion','review','~\nPrevia presentación del documento de identidad.','policy:2'],
    ['detalle','keep','~\nEl software de nóminas ha dejado de funcionar.',null],
    ['reubicado','move','Control de cambios\n~','policy:2']
  ]],
  ['cold-room','en','Samples can remain in room C.',[
    ['rule','review','~\nOnly after a second temperature check.','policy:2'],
    ['manual','review','~','WI-408:1',[doc('The samples must be transferred before midnight.','WI-408')]],
    ['elsewhere','keep','~',null,[doc('The instructions for storage lockers take precedence in the lobby.','WI-409')]]
  ],'# Retention per WI-408'],
  ['registro','es','Los operarios completan el registro en papel.',[
    ['parcial','review','~ Sin embargo, para el turno de tarde se exige una copia digital.','policy:1'],
    ['excluido','review','~\nSolo los responsables pueden hacerlo.','policy:2'],
    ['previo','keep','~\n# Facturación\nSolo los responsables pueden confirmar el cobro.',null]
  ]],
  ['validation','en','The reviewer may validate the drawing.',[
    ['signature','review','~\nAn additional signature is required.','policy:2'],
    ['new-section','keep','~\n# Visitor parking\nAn additional permit is required.',null],
    ['out-of-scope','keep','~\nOnly the cashier can refund deposits.',null]
  ]],
  ['custodia','es','El archivo entrega copias certificadas.',[
    ['cierre','review','~\nLa ventanilla está fuera de servicio.','policy:2'],
    ['permiso','review','~\nSolo con permiso expreso.','policy:2'],
    ['asunto','keep','~\nSe requiere cita previa para la peluquería.',null]
  ]]
]);
