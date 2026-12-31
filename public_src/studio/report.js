import { makeReceipt, toAnnotations } from '../next/index.js';
import { el, block, button, modal, flash } from './ui.js';
import { tr, language } from './locale.js';

export function citation(view) {
  const { doc, fragment, link } = view;
  const range = link || fragment;
  return [
    '[' + fragment.id + '] ' + doc.name,
    '“' + (link?.quote ?? fragment.text) + '”',
    tr('offsets') + ' [' + range.start + ', ' + range.end + ')',
    doc.extractor + ' · SHA-256 (' + doc.hashScope + ') ' + doc.sha256,
    tr('version') + ' ' + doc.version,
  ].join('\n');
}

export function textReport(report, sample) {
  return [
    'TraceDocs · ' + tr('audit') + (sample ? ' · ' + tr('sample') : ''),
    report.auditId + ' · ' + report.createdAt,
    report.provider.id + ' ' + report.provider.version + ' · ' + tr('coverage') + ' ' +
      report.coverage.evaluated + '/' + report.coverage.total,
    tr('coverageHint'), tr('limit'), tr('reportSafe'),
    ...report.warnings,
    '', tr('sources').toUpperCase(),
    ...report.documents.flatMap(d => [
      '[' + d.id + '] ' + d.name + ' · ' + d.extractor,
      'SHA-256 (' + d.hashScope + ') ' + d.sha256, tr('version') + ' ' + d.version,
    ]),
    '', tr('claims').toUpperCase(),
    ...report.claims.flatMap(c => [
      '', c.id + ' · ' + tr(c.status), c.text, tr('why_' + c.status),
      tr('coverage') + ' ' + c.coverage.evaluated + '/' + c.coverage.total,
      ...c.citationChecks.map(i => tr('citation') + ' [' + i.reference + '] ' + tr(i.status)),
      ...c.evidence.flatMap(e => [
        '  [' + e.fragmentId + '] ' + tr(e.relation) + ' · UTF-16 [' + e.start + ', ' + e.end + ')',
        '  “' + e.quote + '”',
      ]),
    ]),
  ].join('\n');
}

export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    flash(tr('copied'));
  } catch {
    const preview = el('textarea', { readonly: true, rows: 8, 'aria-label': tr('report') }, text);
    if (!document.querySelector('dialog[open]')) {
      modal(tr('copyManually'), block('modal-content', preview), tr('close'));
      preview.select();
    } else {
      document.querySelector('dialog textarea[readonly]')?.select();
      const feedback = document.querySelector('dialog .copy-message');
      if (feedback) feedback.textContent = tr('copyManually');
    }
  }
}

export function exportReport(view) {
  const { report, sample, claim } = view;
  const format = el('select', { 'aria-label': tr('export') },
    el('option', { value: 'txt' }, tr('textReport')),
    el('option', { value: 'receipt' }, tr('receiptReport') + ' · ' + claim.id),
    el('option', { value: 'json' }, tr('jsonReport')),
    el('option', { value: 'annotations' }, tr('annotationsReport')));
  const preview = el('textarea', { readonly: true, rows: 12, spellcheck: false, 'aria-label': tr('report') });
  const hint = el('p');
  const message = block('copy-message');
  message.setAttribute('role', 'status');
  let generation = 0, content = '';
  const save = button(tr('download'), download, { symbol: 'download', css: 'primary' });
  const clip = button(tr('copy'), () => copy(content), { symbol: 'copy' });
  async function draw() {
    const current = ++generation, choice = format.value;
    hint.textContent = tr(choice === 'receipt' ? 'receiptHint' : choice === 'annotations' ? 'annotationsHint' : 'exportHint');
    save.disabled = clip.disabled = true;
    content = preview.value = '';
    message.textContent = tr('exportBusy');
    try {
      const result = choice === 'receipt' ? await makeReceipt(report, claim.id)
        : choice === 'annotations' ? await toAnnotations(report)
        : choice === 'txt' ? textReport(report, sample) : report;
      if (current !== generation) return;
      content = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
      const short = content.length > 100000;
      preview.value = short ? content.slice(0,100000) + '…' : content;
      preview.scrollTop = 0;
      message.textContent = short ? tr('truncatedExport') : '';
      save.disabled = clip.disabled = false;
    } catch {
      if (current === generation) message.textContent = tr('exportError');
    }
  }
  format.addEventListener('change', draw);
  draw();
  function download() {
    const { value } = format;
    const type = value === 'txt' ? 'text/plain' : value === 'annotations' ? 'application/ld+json' : 'application/json';
    const suffix = value === 'receipt' ? claim.id + '.receipt.json' : value === 'annotations' ? 'jsonld' : value;
    const href = URL.createObjectURL(new Blob([content], { type: type + ';charset=utf-8' }));
    const anchor = el('a', { href, download: 'tracedocs-' + (sample ? 'example-' : '') + language() + '.' + suffix });
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
  }
  modal(tr('exportTitle'), block('modal-content', format, hint, preview, message,
    block('modal-actions', clip, save)), tr('close'), 'wide', () => { generation++; content = ''; });
}
