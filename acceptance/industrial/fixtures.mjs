// Fully fictional procedures. These are not manufacturing instructions.
// Each row: prior claim, revised passage, review action, reason, optional new evidence.
const K='keep', R='review', M='repair_citation';
const groups = [
['sampling','en',[
 ['Operators collect two retention samples per lot.','Operators collect three retention samples per lot.',R,'Number changed.'],
 ['Retention samples are stored for 30 days.','Retention samples are stored for 30 days.',K,'Unchanged retention requirement.'],
 ['The receiving clerk records the material code.','The receiving clerk records the material code and supplier lot.',R,'A new mandatory field was added.'],
 ['Completed sampling records are signed by the operator.','Completed sampling records are approved by a supervisor.',R,'Responsible role changed.'],
 ['The sample cabinet is marked with a blue label.','The sample cabinet is marked with a blue label.',K,'No change.']]],
['equipment','en',[
 ['The balance is checked at the start of each shift.','The balance is checked at the start of each shift and after maintenance.',R,'Extra check condition.'],
 ['The instrument ID is recorded on the worksheet.','The instrument ID is recorded on the worksheet.',K,'No change.'],
 ['A failed check permits continued use.','A failed check prohibits continued use.',R,'Permission reversed.'],
 ['The reference mass may be used for one year.','The reference mass may be used for six months.',R,'Validity interval shortened.'],
 ['The supervisor signs the monthly log.','The supervisor signs the monthly log.',K,'Unchanged sign-off.']]],
['labelling','en',[
 ['Each sample carries a unique batch code.','Each sample carries a unique batch code.',K,'Unchanged.'],
 ['Temporary labels may be handwritten.','Temporary labels may be handwritten only during a printer outage.',R,'Permission narrowed.'],
 ['The expiry date is printed on the outer label.','The expiry date is printed on the inner label.',R,'Location changed.'],
 ['The reference sticker is optional.','The reference sticker is mandatory.',R,'Optional became mandatory.'],
 ['Damaged labels are replaced before storage.','Damaged labels are replaced before storage.',K,'Unchanged.']]],
['deviation','en',[
 ['The operator opens a deviation within 24 hours.','The operator opens a deviation within 4 hours.',R,'Deadline shortened.'],
 ['Deviation numbers are unique.','Deviation numbers are unique.',K,'Unchanged.'],
 ['Minor deviations may be closed by production.','Minor deviations may be closed by production.',R,'Quality authorization now applies via a separate directive.',['annex','Quality approval is required before any deviation can be closed.']],
 ['Critical deviations are escalated immediately.','Critical deviations are escalated immediately.',K,'Unchanged.'],
 ['The record is kept electronically.','The record is kept in an electronic system.',K,'Equivalent wording.']]],
['training','en',[
 ['New analysts complete supervised training.','New analysts complete supervised training.',K,'Unchanged.'],
 ['Refresher training is required every 24 months.','Refresher training is required every 12 months.',R,'Recertification interval shortened.'],
 ['Trainees can sign completed checks.','Trainees can sign completed checks only with a countersignature.',R,'New authorization requirement.'],
 ['Training records include the revision identifier.','Training records include the revision identifier.',K,'Unchanged.'],
 ['A paper training record may substitute for a digital record.','Section withdrawn; the training system is the record of reference.',R,'Former permission removed.']]],
['supplier','en',[
 ['Supplier declarations are reviewed annually.','Supplier declarations are reviewed annually.',K,'Unchanged.'],
 ['A new supplier can be used after purchasing approval.','A new supplier can be used after purchasing approval.',R,'Conflicting current directive.',['annex','A new supplier cannot be used until Quality has approved it.']],
 ['Supplier changes are tracked in the register.','Supplier changes are tracked in the register.',K,'Unchanged.'],
 ['The review period is 60 days.','The review period is 45 days.',R,'Deadline changed.'],
 ['The purchasing code is optional.','The purchasing code is optional.',K,'Unchanged.']]],
['documents','en',[
 ['The archive preserves each superseded revision.','The archive preserves each superseded revision.',K,'Unchanged.'],
 ['Obsolete copies are removed within seven days.','Obsolete copies are removed within two days.',R,'Time limit changed.'],
 ['The footer displays the revision number.','The footer displays the revision number.',K,'Unchanged.'],
 ['Draft procedures may be used during training.','Draft procedures may not be used during training.',R,'Permission reversed.'],
 ['The approval record is retained for five years.','The approval record is retained for five years.',K,'Unchanged.']]],
['release','en',[
 ['The analyst completes the release checklist.','The analyst completes the release checklist.',K,'Unchanged.'],
 ['Quality releases material after review.','Quality releases material after review.',R,'Indirect restriction from temporary hold.',['annex','The release system is locked until the investigation is complete.']],
 ['The lot status is displayed in the register.','The lot status is displayed in the register.',K,'Unchanged.'],
 ['A missing test result permits provisional release.','A missing test result does not permit provisional release.',R,'Permission reversed.'],
 ['The final decision includes the reviewer name.','The final decision includes the reviewer name.',K,'Unchanged.']]],
['muestras','es',[
 ['Se registra una muestra de referencia por lote.','Se registran dos muestras de referencia por lote.',R,'Cambia el número de muestras.'],
 ['El código de lote figura en el registro.','El código de lote figura en el registro.',K,'Sin cambios.'],
 ['El técnico entrega la muestra al final del turno.','El técnico entrega la muestra antes de finalizar la pesada.',R,'Cambia el momento.'],
 ['El armario está identificado con una etiqueta verde.','El armario está identificado con una etiqueta verde.',K,'Sin cambios.'],
 ['El supervisor revisa el formulario semanalmente.','El supervisor revisa el formulario diariamente.',R,'Cambia la frecuencia.']]],
['pesaje','es',[
 ['La segunda comprobación es opcional.','La segunda comprobación es obligatoria.',R,'Cambia la obligación.'],
 ['El identificador de fórmula figura en la hoja.','El identificador de fórmula figura en la hoja.',K,'Sin cambios.'],
 ['El resultado se registra con una cifra decimal.','El resultado se registra con dos cifras decimales.',R,'Cambia la precisión documental.'],
 ['El operador comprueba el identificador de lote.','El operador comprueba el identificador de lote.',K,'Sin cambios.'],
 ['El registro puede cerrarse sin firma.','El registro no puede cerrarse sin firma.',R,'Se revoca el permiso.']]],
['limpieza','es',[
 ['La hoja de limpieza se archiva cada semana.','La hoja de limpieza se archiva cada semana.',K,'Sin cambios.'],
 ['La revisión de limpieza se realiza al terminar el turno.','La revisión de limpieza se realiza al cambiar de producto.',R,'Cambia el evento que activa la revisión.'],
 ['Las incidencias se anotan en el registro.','Las incidencias se anotan en el registro.',K,'Sin cambios.'],
 ['Se permite omitir la revisión en equipos nuevos.','Se permite omitir la revisión en equipos nuevos solo con autorización escrita.',R,'Nueva condición.'],
 ['La firma del técnico es suficiente.','La firma del técnico y del supervisor es necesaria.',R,'Nuevo requisito de autorización.']]],
['calibracion','es',[
 ['El certificado se conserva durante tres años.','El certificado se conserva durante cinco años.',R,'Plazo de conservación distinto.'],
 ['El número de serie identifica al instrumento.','El número de serie identifica al instrumento.',K,'Sin cambios.'],
 ['La verificación externa tiene una frecuencia anual.','La verificación externa se realiza una vez al año.',K,'Paráfrasis equivalente.'],
 ['Se permite usar el equipo durante una revisión pendiente.','Se prohíbe usar el equipo durante una revisión pendiente.',R,'Revocación.'],
 ['La orden de trabajo contiene la fecha.','La orden de trabajo contiene la fecha.',K,'Sin cambios.']]],
['auditorias','es',[
 ['El responsable informa de las observaciones en 15 días.','El responsable informa de las observaciones en 5 días.',R,'Plazo cambia.'],
 ['Las observaciones tienen un identificador único.','Las observaciones tienen un identificador único.',K,'Sin cambios.'],
 ['Se permite cerrar una observación sin evidencia.','No se permite cerrar una observación sin evidencia.',R,'Permiso revocado.'],
 ['El auditor registra la fecha de visita.','El auditor registra la fecha de visita.',K,'Sin cambios.'],
 ['La documentación de auditoría se conserva en el servidor.','La documentación de auditoría se conserva en el servidor.',K,'Sin cambios.']]],
['almacen','es',[
 ['El inventario se revisa mensualmente.','El inventario se revisa semanalmente.',R,'Frecuencia distinta.'],
 ['El responsable confirma la recepción en el sistema.','El responsable confirma la recepción en el sistema.',K,'Sin cambios.'],
 ['Las muestras se pueden trasladar al almacén de reserva.','Las muestras se pueden trasladar al almacén de reserva.',R,'Nueva orden indirecta que bloquea el uso del almacén.',['annex','El almacén de reserva está cerrado definitivamente.']],
 ['El código de ubicación consta en el registro.','El código de ubicación consta en el registro.',K,'Sin cambios.'],
 ['La revisión corresponde al departamento de almacén.','La revisión corresponde al departamento de calidad.',R,'Cambia el responsable.']]],
['metodos','es',[
 ['La versión del método se anota antes del ensayo.','La versión del método se anota antes del ensayo.',K,'Sin cambios.'],
 ['Los resultados duplicados se registran por separado.','Los resultados duplicados se registran por separado.',K,'Sin cambios.'],
 ['Los criterios de aceptación figuran en la tabla A.','Los criterios de aceptación figuran en la tabla B.',R,'Referencia a otra tabla.'],
 ['El informe provisional puede emitirse sin completar la revisión.','El informe provisional puede emitirse solo después de completar la revisión.',R,'Condición nueva.'],
 ['El informe conserva el identificador original.','El informe conserva el identificador original.',K,'Sin cambios.']]],
['muestreo-tabla','es',[
 ['Zona A | Frecuencia: 7 días | Responsable: técnico.','Zona A | Frecuencia: 3 días | Responsable: técnico.',R,'Cambio en celda de periodicidad.'],
 ['Zona B | Frecuencia: 14 días | Responsable: supervisor.','Zona B | Frecuencia: 14 días | Responsable: supervisor.',K,'Sin cambios.'],
 ['Zona C | Frecuencia: 1 día | Responsable: técnico.','Zona C | Frecuencia: 1 día | Responsable: calidad.',R,'Cambia la celda de responsabilidad.'],
 ['Zona D | Frecuencia: 30 días | Responsable: supervisor.','Zona D | Frecuencia: 30 días | Responsable: supervisor.',K,'Sin cambios.'],
 ['Zona E | Estado: operativo.','Zona E | Estado: suspendido.',R,'Cambia el estado.']]],
['relocated','en',[
 ['Log the operator identifier.','Log the operator identifier.',M,'Unique literal moved.'],
 ['Retain the worksheet electronically.','Retain the worksheet electronically.',M,'Unique literal moved.'],
 ['Record the equipment code.','Record the equipment code.',M,'Unique literal moved.'],
 ['File the review date.','File the review date.',M,'Unique literal moved.'],
 ['Keep the original sample number.','Keep the original sample number.',M,'Unique literal moved.']],{shift:true}],
['expiry','en',[
 ['The outgoing inspection checklist is in force.','The outgoing inspection checklist is in force.',R,'Document expires without replacement.'],
 ['A reviewer confirms the inspection location.','A reviewer confirms the inspection location.',R,'Document expires without replacement.'],
 ['The identifier is printed on the log.','The identifier is printed on the log.',R,'Document expires without replacement.'],
 ['The supervisor signs the record.','The supervisor signs the record.',R,'Document expires without replacement.'],
 ['The current form is used for every inspection.','The current form is used for every inspection.',R,'Document expires without replacement.']],{expiry:true}],
['missing-page','en',[
 ['Each equipment record includes an identifier.','Each equipment record includes an identifier.',R,'Incomplete extraction; cannot confirm.'],
 ['The log records the operator name.','The log records the operator name.',R,'Incomplete extraction; cannot confirm.'],
 ['The technician confirms the check date.','The technician confirms the check date.',R,'Incomplete extraction; cannot confirm.'],
 ['The report uses a revision number.','The report uses a revision number.',R,'Incomplete extraction; cannot confirm.'],
 ['The equipment record is retained.','The equipment record is retained.',R,'Incomplete extraction; cannot confirm.']],{missing:true}],
['future','es',[
 ['El informe se conserva durante diez años.','El informe se conserva durante diez años.',K,'La enmienda futura no está vigente.'],
 ['El centro utiliza la versión vigente del formulario.','El centro utiliza la versión vigente del formulario.',K,'Sin cambios.'],
 ['El registro lleva una firma electrónica.','El registro lleva una firma electrónica.',K,'Sin cambios.'],
 ['El número de lote se registra al inicio.','El número de lote se registra al inicio.',K,'Sin cambios.'],
 ['El supervisor revisa la hoja al finalizar.','El supervisor revisa la hoja al finalizar.',K,'Sin cambios.']],{future:'El informe se conserva durante dos años.'}]
];

// Deliberately group-wise split, fixed before running. Author-created, not blind.
export const dataset = groups.map(([id,language,rows,opts={}],i)=>{
  const before=rows.map(r=>r[0]).join('\n');
  const after=(opts.shift?['# Revised document','Administrative header',...rows.map(r=>r[1])]:rows.map(r=>r[1])).join('\n');
  const doc=(text,extra={})=>({id:'sop',name:'Fictional procedure '+id,text,...extra});
  const extra=rows.flatMap(r=>r[4]?[{id:r[4][0],name:'Fictional annex',text:r[4][1]}]:[]);
  if(opts.future) extra.push({id:'future',name:'Future amendment',text:opts.future,validFrom:'2026-03-01'});
  const revision={...(opts.expiry?{validTo:'2026-02-01'}:{}),...(opts.missing?{warnings:['PDF_PAGE_WITHOUT_TEXT']}:{})};
  return {id,language,split:i<15?'development':'transfer',input:{before:{documents:[doc(before)]},after:{documents:[doc(after,revision),...extra]},beforeDate:'2026-01-01',afterDate:'2026-02-01',claims:rows.map((r,j)=>({text:r[0],citations:['sop:'+(j+1)]}))},gold:rows.map((r,j)=>({id:id+'-'+(j+1),action:r[2],severity:r[2]===R?'mandatory':'normal',rationale:r[3],before:[{documentId:'sop',quote:r[0]}],after:opts.expiry||opts.missing?[]:[{documentId:'sop',quote:r[1]},...(r[4]?[{documentId:r[4][0],quote:r[4][1]}]:[])]}))};
});
