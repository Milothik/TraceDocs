import { el, block, button, data, txt, modal, excerpt, icon } from './ui.js';
import { tr, format } from './locale.js';
import { limits, inspectCollection } from '../next/source.js';
import { parseClaims } from '../next/claims.js';
import { evaluate } from './runner.js';

export function editAudit(base, onComplete) {
  const sources = [...(base?.input.documents ?? [])];
  const files = new Map(base?.files);
  const knownIds = new Set(sources.map(source => source.id));
  const jobs = new AbortController();
  const status = el('p', { class: 'editor-status', role: 'status' });
  const errors = el('p', { class: 'editor-error', role: 'alert' });
  const progress = el('progress', { hidden: true, 'aria-label': tr('processing') });
  const list = block('input-list');
  const answer = el('textarea', {
    id: 'editor-answer', rows: 5, maxlength: limits.answer, required: true,
    spellcheck: false, autocomplete: 'off', placeholder: tr('answerHint'),
  }, base?.input.answer || '');
  const fileInput = el('input', { type: 'file', multiple: true, hidden: true, 'aria-label': tr('addFile'),
    accept: '.pdf,.docx,.txt,.csv,.md,.json,.js,.mjs,.py,.ts,.html,.xml,.css,.sql,.yaml,.yml,.toml,.sh',
    onchange: e => {
      const files = [...e.target.files];
      e.target.value = '';
      addFiles(files);
    },
  });
  const name = el('input', { type: 'text', maxlength: 300, id: 'input-title', autocomplete: 'off' });
  const text = el('textarea', { rows: 5, id: 'input-text', maxlength: limits.characters,
    spellcheck: false, autocomplete: 'off', placeholder: tr('draft') });
  const paste = el('div', { hidden: true, class: 'paste-box' },
    el('label', { for: name.id }, tr('name')), name,
    el('label', { for: text.id }, tr('paste')), text,
    block('modal-actions',
      button(tr('cancel'), () => { paste.hidden = true; focusPaste.focus(); }),
      button(tr('add'), () => { if (saveText()) answer.focus(); }, { css: 'primary', symbol: 'plus' })));
  const focusPaste = button(tr('addText'), () => {
    paste.hidden = false;
    if (!name.value) name.value = tr('source') + ' ' + (sources.length + 1);
    text.focus();
  }, { symbol: 'marker' });
  const fields = el('fieldset', {},
    el('legend', {}, tr('inputSources')),
    list,
    block('add-row', button(tr('addFile'), () => fileInput.click(), { symbol: 'upload' }), fileInput, focusPaste),
    paste, el('p', {}, tr('dataLimit')),
    el('label', { for: answer.id }, tr('answer')), answer,
    el('p', {}, tr('answerHint') + ' ' + tr('checkLimit')));
  const start = button(tr('start'), submit, { symbol: 'check', css: 'primary' });
  const cancel = button(tr('cancel'), () => dialog.close());
  let completed;
  const dialog = modal(tr(base ? 'edit' : 'new'), block('modal-content',
    el('p', { class: 'safe' }, icon('lock', 15), tr('localHint')), fields, status, progress, errors,
    block('modal-actions', cancel, start)), tr('close'), 'wide editor', () => {
      jobs.abort();
      if (completed) onComplete(completed);
    });

  function busy(message) {
    status.textContent = message;
    start.disabled = fields.disabled = !!message;
    progress.hidden = !message;
    if (message) {
      errors.textContent = '';
      progress.removeAttribute('value');
    }
  }

  function validSize(items) {
    return items.length <= limits.documents &&
      items.reduce((n, d) => n + d.text.length, 0) <= limits.characters;
  }

  function uniqueId(suggestion) {
    let candidate = suggestion;
    let suffix = 2;
    while (knownIds.has(candidate)) candidate = suggestion.slice(0, 55) + '_' + suffix++;
    knownIds.add(candidate);
    return candidate;
  }

  function saveText() {
    errors.textContent = '';
    if (!text.value.trim() || text.value.includes('\0')) {
      errors.textContent = tr('noText');
      text.focus();
      return false;
    }
    const proposed = { name: name.value.trim() || tr('source'), text: text.value };
    if (!validSize([...sources, proposed])) {
      errors.textContent = tr('tooBig');
      return false;
    }
    sources.push({ ...proposed, id: uniqueId('d' + (sources.length + 1)) });
    paste.hidden = true;
    text.value = name.value = '';
    showList();
    return true;
  }

  async function addFiles(selection) {
    if (!selection.length || fields.disabled) return;
    if (sources.length + selection.length > limits.documents ||
        selection.some(file => file.size > 25 * 1024 * 1024)) {
      errors.textContent = tr('tooBig');
      return;
    }
    busy(tr('loading'));
    try {
      const { readDocument } = await import('../next/files.js');
      const staged = [];
      for (const file of selection) {
        jobs.signal.throwIfAborted();
        const doc = await readDocument(file, { signal: jobs.signal });
        staged.push({ doc, file });
        if (!validSize([...sources, ...staged.map(x => x.doc)])) {
          errors.textContent = tr('tooBig');
          return;
        }
      }
      jobs.signal.throwIfAborted();
      for (const { doc, file } of staged) {
        const id = uniqueId(doc.id);
        sources.push({ ...doc, id });
        if (file.name.toLowerCase().endsWith('.pdf')) files.set(id, file);
      }
      showList();
      answer.focus();
    } catch {
      errors.textContent = tr('readError');
    } finally { busy(''); }
  }

  function showList() {
    list.replaceChildren(...sources.map(source => {
      const remove = button(tr('remove') + ' ' + source.name, () => {
        sources.splice(sources.indexOf(source), 1);
        files.delete(source.id);
        showList();
        focusPaste.focus();
      }, { symbol: 'close', iconOnly: true, css: 'quiet' });
      const preview = el('details', {}, el('summary', {}, icon('source', 17), data(source.name),
        el('code', {}, source.id), txt(tr('inspectDraft'), 'sr')));
      preview.addEventListener('toggle', async () => {
        if (!preview.open || preview.childElementCount > 1) return;
        const output = block('draft-preview');
        preview.append(output);
        try {
          const { fragments } = await inspectCollection([source]);
          let index = 0;
          function append() {
            const rows = fragments.slice(index, index + 25);
            index += rows.length;
            more.remove();
            for (const row of rows) {
              output.append(block('draft-row', el('code', {}, '[' + row.id + ']'), data(excerpt(row.text, 150))));
            }
            if (index < fragments.length) output.append(more);
          }
          const more = button(tr('next'), append, { css: 'compact' });
          append();
        } catch { output.textContent = tr('readError'); }
      });
      return block('input-item', preview, remove);
    }));
  }

  async function submit() {
    if (fields.disabled || jobs.signal.aborted) return;
    errors.textContent = '';
    if (!paste.hidden && text.value.trim() && !saveText()) return;
    if (!sources.length || !answer.value.trim()) {
      errors.textContent = tr('needData');
      (!sources.length ? focusPaste : answer).focus();
      return;
    }
    const input = { documents: sources, answer: answer.value };
    try { parseClaims(input); }
    catch {
      errors.textContent = tr('error') + ' ' + tr('checkLimit');
      answer.focus();
      return;
    }
    busy(tr('processing'));
    cancel.focus();
    try {
      const report = await evaluate(input, jobs.signal, ({ completed, total }) => {
        progress.max = total || 1;
        progress.value = completed;
        status.textContent = tr('processing') + ' ' + format(completed) + ' / ' + format(total);
      });
      jobs.signal.throwIfAborted();
      if (!dialog.open) return;
      completed = { input, report, files };
      dialog.close();
    } catch {
      if (!jobs.signal.aborted) errors.textContent = tr('error') + ' ' + tr('checkLimit');
      busy('');
    }
  }

  showList();
  if (base) answer.focus();
}
