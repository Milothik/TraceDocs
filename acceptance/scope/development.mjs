import {doc,expand} from './cases.mjs';
export const development=expand([
  ['return-box','en','Operators may reuse clean crates.',[
    ['authorization','review','~\nA written waiver is required before reuse.','policy:2'],
    ['adjacent','review','~\nOnly the plant lead can approve reuse.','policy:2'],
    ['unrelated','keep','~\nAn invoice is required for travel.',null],
    ['edit','keep','~ Printed in the new typeface.',null]
  ]],
  ['muestras','es','Se pueden retirar los frascos.',[
    ['condicion','review','~\nSe necesita el visto bueno del responsable.','policy:2'],
    ['excepcion','review','~\n\nSalvo los de la serie piloto.','policy:2'],
    ['otro','keep','~\n# Pagos\nSe requiere permiso para pagos.',null],
    ['traslado','move','Resumen\n~','policy:2']
  ]],
  ['night-key','en','Night crews may collect keys.',[
    ['blocked','review','~\nThe issue counter is unable to release them.','policy:2'],
    ['next-day','review','~\nAccess requires advance booking.','policy:2'],
    ['different-service','keep','~\nThe mailroom cannot accept parcels.',null],
    ['changed-subject','keep','~\n# Cafeteria\nOnly visitors may pay in cash.',null]
  ]],
  ['firmas','es','El técnico firma el acta.',[
    ['segunda','review','~ También debe firmar el supervisor.','policy:1'],
    ['retirada','review','Ya no se tramitan actas.',null],
    ['control','keep','~\nLa sala es de color azul.',null],
    ['distinta','keep','~\n# Dietas\nSe exige copia del billete.',null]
  ]],
  ['sieve','en','Check the mesh before start-up.',[
    ['event','review','~\nRepeat after cleaning.','policy:2'],
    ['in-line','review','~ Repeat whenever the line stops.','policy:1'],
    ['irrelevant','keep','~\nRotate the duty roster weekly.',null],
    ['move','move','Cover\n~','policy:2']
  ]],
  ['permiso','es','Se admite la entrada de proveedores.',[
    ['anexo','review','~','AN-21:1',[doc('Solo se admite personal acreditado.','AN-21')]],
    ['inactivo','keep','~',null,[doc('Solo se admite personal acreditado.','AN-21',{validFrom:'2026-09-01'})]],
    ['distinto','keep','~',null,[doc('La tarifa del aparcamiento tiene prioridad.','AN-31')]]
  ],'# Acceso según AN-21'],
  ['override','en','Operators may inspect gauges remotely.',[
    ['global','review','~','order:1',[doc('This order overrides all procedures.','order')]],
    ['overlap','review','~','order:1',[doc('The new gauge protocol takes precedence.','order')]],
    ['other','keep','~',null,[doc('Parking terms take precedence in the garage.','parking')]]
  ]],
  ['muelle','es','Se admiten entregas por la tarde.',[
    ['otro-punto','review','~\nLa recepción no puede admitir cargas.','policy:2'],
    ['inicial','review','~ Se requiere cita previa.','policy:1'],
    ['limitacion','review','~\nA partir de ahora, únicamente con autorización.','policy:2'],
    ['aparte','keep','~\nLa imprenta no puede editar los folletos.',null]
  ]],
  ['relay','en','At each changeover verify the relay.',[
    ['same','keep','~',null],
    ['section','review','~\nChecklist ID 50.\nNote: A second check is mandatory.','policy:3'],
    ['unrelated','keep','~\nChecklist ID 50.\nNote: Visitors must wear badges.',null],
    ['frequency','review','At every third changeover verify the relay.','policy:1']
  ]],
  ['vista','es','Se permite consultar el parte.',[
    ['oculto','review','~\n\nEs obligatorio presentar la tarjeta.','policy:2'],
    ['otro','keep','~\nEs obligatorio sellar los palés.',null],
    ['futuro','keep','~',null,[doc('Se suspende la consulta del parte.','parte',{validFrom:'2026-06-02'})]]
  ]]
]);
