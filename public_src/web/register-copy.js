import {t} from './common.js';

export const kindName=key=>({
  requirement:t('Requirement','Requisito'),instruction:t('Instruction','Instrucción'),checklist:t('Checklist','Lista de control'),
  training:t('Training','Formación'),decision:t('Decision','Decisión'),answer:t('Agent answer','Respuesta del agente')
})[key];
export const stateName=key=>({
  NEW:t('New','Nuevo'),RECHECK:t('Review again','Volver a revisar'),REVIEWED:t('Reviewed','Revisado'),
  REVISE:t('Needs a change','Necesita cambios'),ESCALATED:t('Escalated','En consulta'),PENDING:t('Pending','Pendiente')
})[key];
export const decisionName=key=>({
  retain:t('Keep after review','Conservar tras revisar'),revise:t('Request changes','Pedir cambios'),
  escalate:t('Ask a specialist','Consultar a un especialista'),pending:t('Leave pending','Dejar pendiente')
})[key];
export const eventName=op=>({
  start:t('Baseline','Inicio'),revise:t('Revision','Revisión'),decide:t('Decision','Decisión')
})[op];
export const why=key=>({
  NEW:t('First recorded','Alta inicial'),
  ENTRY_CHANGED:t('Statement or dependencies edited','Se han editado el texto o los vínculos'),
  SOURCE_CHANGED:t('Source changed','Cambio de fuente'),
  EDITION_CHANGED:t('New edition, same supporting text','Nueva edición con el mismo respaldo'),
  EVIDENCE_CHANGED:t('Evidence changed','Cambió el respaldo'),
  UPSTREAM_CHANGED:t('A prerequisite changed','Cambió un requisito previo'),
  ELIGIBILITY_CHANGED:t('Review conditions changed','Cambiaron las condiciones de revisión'),
  INCOMPLETE:t('Incomplete extraction or evaluation','Extracción o evaluación incompleta'),
  NO_FULL_SUPPORT:t('No full support','Sin respaldo completo'),
  ADVERSE_EVIDENCE:t('Conflicting or partial evidence','Evidencia contradictoria o parcial'),
  INVALID_CITATION:t('Check the citation','Revisar la cita'),
  TRUNCATED:t('Excerpt limit reached','Límite de fragmentos alcanzado'),
  INACTIVE_WATCH:t('Watched document inactive','Documento vigilado inactivo'),
  UPSTREAM_PENDING:t('An earlier step needs review','Un paso anterior requiere revisión')
})[key]??key;
export const issue=code=>({
  workspace:t('Use an intact workspace with two effective dates and verifiable statements.','Usa una sesión intacta con dos fechas de vigencia y afirmaciones verificables.'),
  limit:t('This exceeds the local limits. Archive this file and start a smaller register.','Se supera el límite local. Archiva el archivo y crea un registro más pequeño.'),
  link:t('Check document and entry IDs. Links must exist and cannot form a cycle.','Revisa los identificadores. Los enlaces deben existir y no pueden formar ciclos.'),
  blocked:t('Resolve the evidence or earlier steps before keeping this entry.','Resuelve las dudas o los pasos anteriores antes de conservar este elemento.'),
  file:t('This register could not be verified. Use an intact TraceDocs register file.','No se ha podido verificar el registro. Usa un archivo de registro de TraceDocs sin modificaciones.'),
  input:t('Review the dates, identifiers, sources and statements. No changes were saved.','Comprueba fechas, identificadores, fuentes y afirmaciones. No se guardaron los cambios.'),
  failed:t('Local processing failed. Check this browser and try again.','Falló el proceso local. Comprueba el navegador e inténtalo de nuevo.')
})[code];
