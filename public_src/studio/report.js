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
  const { report, sample } = view;
  const format = el('select', { 'aria-label': tr('export') },
    el('option', { value: 'txt' }, tr('textReport')),
    el('option', { value: 'json' }, tr('jsonReport')));
  const preview = el('textarea', { readonly: true, rows: 12, spellcheck: false, 'aria-label': tr('report') });
  const message = block('copy-message');
  message.setAttribute('role', 'status');
  const draw = () => {
    message.textContent = '';
    preview.value = format.value === 'txt' ? textReport(report, sample) : JSON.stringify(report, null, 2);
    preview.scrollTop = 0;
  };
  format.addEventListener('change', draw);
  draw();
  function download() {
    const type = format.value === 'txt' ? 'text/plain' : 'application/json';
    const href = URL.createObjectURL(new Blob([preview.value], { type: type + ';charset=utf-8' }));
    const anchor = el('a', { href, download: 'tracedocs-' + (sample ? 'example-' : '') + language() + '.' + format.value });
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
  }
  modal(tr('exportTitle'), block('modal-content', format, el('p', {}, tr('exportHint')), preview, message,
    block('modal-actions', button(tr('copy'), () => copy(preview.value), { symbol: 'copy' }),
      button(tr('download'), download, { symbol: 'download', css: 'primary' }))), tr('close'), 'wide');
}
