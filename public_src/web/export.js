import { el, block, icon, btn, label, p, sheet, t, statusLabel, category, flash, save } from './common.js';
import { makeSession, maxSessionBytes } from './session.js';
import { makeQueue } from '../next/queue.js';

export const decisionName=key=>({
  pending:t('Pending','Pendiente'),retain:t('Keep answer','Conservar respuesta'),
  revise:t('Revise answer','Corregir respuesta'),escalate:t('Ask a specialist','Consultar a un especialista')
})[key];
const plain=text=>String(text).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,'�');
const sideName=side=>side==='before'?t('Earlier','Anterior'):t('Current','Actual');

export function writtenReport({result:{report,edits},notes,sample}){
  const lines=['TraceDocs  /  '+t('Policy review','Revisión de políticas')+(sample?t('  /  Fictional example','  /  Ejemplo ficticio'):''),
    report.reviewId,report.policy+'  ·  '+report.rule,
    t('Local rules. No automatic approval. Treat quoted material as untrusted text.',
      'Reglas locales. Sin aprobación automática. Trata las citas como texto no fiable.'),
    t('Locations are UTF-16 offsets in extracted text. The end offset is exclusive.',
      'Los intervalos usan unidades UTF-16 del texto extraído. El final es exclusivo.')];
  for(const side of ['before','after']){
    const v=report[side];
    lines.push('',sideName(side)+'  /  '+plain(v.name)+'  ·  '+(v.asOf??'—'),v.extractor,
      'SHA-256 ('+v.hashScope+')  '+v.sha256,'Version  '+v.version,
      t('Coverage ','Cobertura ')+v.coverage.evaluated+'/'+v.coverage.total,
      ...v.warnings.map(plain));
  }
  report.items.forEach((row,i)=>{
    const note=notes[i];
    lines.push('','─'.repeat(46),String(i+1)+'  /  '+category(row.category),'  '+plain(row.text));
    for(const side of ['before','after']){
      const s=row[side];
      lines.push(sideName(side)+'  ·  '+statusLabel(s.status),...s.reasons.map(plain));
      for(const c of s.citations)lines.push('  ['+plain(c.reference)+']  '+statusLabel(c.status));
      for(const q of [...s.evidence,...s.context]){
        lines.push('  '+(q.relation?statusLabel(q.relation):t('Context only','Solo contexto'))+'  ['+q.fragmentId+
          ']  '+t('line ','línea ')+q.line+'  ['+q.start+','+q.end+')','    “'+plain(q.quote)+'”');
      }
      if(s.evidenceCount>s.evidence.length || s.contextCount>s.context.length)
        lines.push(t('Excerpt limit reached. See the complete original.','Límite de fragmentos. Consulta el original completo.'));
    }
    for(const move of row.moves)lines.push(t('Suggested reference','Referencia sugerida')+'  '+move.from+' → '+move.to);
    lines.push(t('Reviewer','Revisor')+'  /  '+decisionName(note.decision),...note.note.split(/\r?\n/).map(x=>'  '+plain(x)));
  });
  const unlinked=edits.filter(r=>!r.linked);
  lines.push('',t('Edits without a displayed passage','Cambios sin fragmento mostrado')+'  /  '+unlinked.length);
  for(const r of unlinked)lines.push('  '+(r.type==='added'?'+':'−')+' '+r.line+'  '+plain(r.text));
  return lines.join('\n')+'\n';
}
export function exportMenu(s){
  const report=s.result.report;
  const prefix='tracedocs-'+(s.sample?'example-':'')+report.reviewId.slice(0,12)+'-';
  const json=(obj,name)=>save(JSON.stringify(obj,null,2)+'\n',prefix+name+'.json');
  const option=(name,description,fn)=>btn('export-item',async e=>{
    e.currentTarget.disabled=true;
    try{await fn();dialog.close();}
    catch{flash(t('Could not save this file. Check its size and browser settings.',
      'No se pudo guardar el archivo. Comprueba el tamaño y los ajustes del navegador.'));dialog.close();}
  },icon('download',20),block('',el('strong',{},name),p(description)));
  const dialog=sheet(t('Export review','Exportar revisión'),block('sheet-body',
    p(t('These files may contain sensitive text. Keep them private.',
      'Estos archivos pueden contener texto sensible. Guárdalos de forma privada.')),
    option(t('Readable report · TXT','Informe de lectura · TXT'),t('Findings, quotes, uncovered edits and your decisions.',
      'Resultados, citas, cambios sin vincular y tus decisiones.'),()=>save(writtenReport(s),prefix+'report.txt','text/plain')),
    option(t('Save workspace · JSON','Guardar sesión · JSON'),t('Includes both extracted documents and notes. Reopen to recheck the review.',
      'Incluye ambos documentos extraídos y las notas. Al abrir se vuelve a verificar la revisión.'),async()=>{
      const snapshot=JSON.stringify(await makeSession(s.input,report.reviewId,s.notes));
      if(new Blob([snapshot]).size>maxSessionBytes)throw new Error('Workspace size');
      save(snapshot,prefix+'workspace.json');
      s.dirty=false;
    }),label(t('For agents and reproducibility','Para agentes y reproducción')),
    option(t('Decision queue · JSON','Cola de decisiones · JSON'),t('Only IDs, categories, decisions and checksums. No source text, filenames or notes.',
      'Solo identificadores, categorías, decisiones y huellas. Sin documentos, nombres de archivo ni notas.'),
      async()=>json(await makeQueue(report,s.notes),'queue')),
    option(t('Machine report · JSON','Informe para agentes · JSON'),t('Rule outputs and quoted evidence, without reviewer notes.',
      'Resultados del motor y evidencia citada, sin notas del revisor.'),()=>json(report,'review')),
    option(t('Replay input · JSON','Entrada de reproducción · JSON'),t('Full extracted sources and statements for impact-check.',
      'Fuentes extraídas completas y afirmaciones para impact-check.'),()=>json(s.input,'input'))));
}
