import { reviewPassages } from '../next/review.js';
import { block, button, data, el, excerpt, icon, modal, select, txt } from './ui.js';
import { location, records, tone, verdict } from './status.js';
import { exactSelection, segments, validRect } from './model.js';
import { citation, copy } from './report.js';
import { tr, format } from './locale.js';

function details(view) {
  const { doc, fragment } = view;
  const selection = exactSelection(view);
  modal(tr('details'), block('modal-content',
    el('h3', {}, data(doc.name)), selection && el('blockquote', { dir: 'auto' }, selection.quote),
    records([
      [tr('fragment'), fragment?.id], [tr('section'), fragment?.section],
      [tr('page'), fragment?.page], [tr('paragraph'), fragment?.paragraph], [tr('line'), fragment?.line],
      [tr('offsets'), selection && '[' + selection.start + ', ' + selection.end + ')'],
      [tr('extractor'), doc.extractor], [tr('sourceId'), doc.id], [tr('relatedDocs'), doc.lineage],
      [tr('fileHash') + ' · ' + doc.hashScope, doc.sha256],
      [tr('rawText') + ' · SHA-256', doc.textHash], [tr('version'), doc.version],
    ])), tr('close'));
}

function review(view, actions) {
  let selected, generation = 0;
  const results = block('outline-items');
  const message = el('p',{role:'status',class:'review-count'});
  const method = select(tr('reviewMethod'),'bm25',[['bm25','BM25'],['olfi',tr('olfiReview')]],draw,'review-method');
  const budget = select(tr('reviewLimit'),'3',['3','5','8'].map(k=>[k,k]),draw,'review-limit');
  const dialog = modal(tr('reviewTitle'), block('modal-content',
    el('blockquote',{dir:'auto'},view.claim.text),
    el('p',{},tr('reviewHint')),
    block('review-controls', el('label',{}, tr('reviewMethod'),method),el('label',{},tr('reviewLimit'),budget)),
    message,results),tr('close'),'wide',()=> { generation++; if (selected) actions.source(selected); });
  function draw() {
    const current = ++generation;
    results.replaceChildren();
    message.textContent = tr('reviewComputing');
    // Let the browser render the pending state before local feature extraction.
    requestAnimationFrame(()=>setTimeout(()=>{
      if (!dialog.open || generation!==current) return;
      try {
        const {candidates,selection,fallback} = reviewPassages(view.report, view.claim.id,
          { method:method.value,limit:Number(budget.value) });
        message.textContent = (fallback ? tr('reviewFallback')+' ' : '')+
          format(candidates.length)+' / '+format(selection.considered)+' '+tr('reviewCount');
        results.replaceChildren(...candidates.map(({fragmentId,rank})=>{
          const f = view.fragments.get(fragmentId);
          return el('button', { type:'button', class:'outline-line review-line',
            onclick:() => { selected = fragmentId; dialog.close(); } },
            el('code',{},rank+' · '+fragmentId),data(excerpt(f.text,220)),txt(view.sources.get(f.documentId).name));
        }));
        if (!candidates.length) results.append(el('p',{},tr('searchEmpty')));
      } catch {
        message.textContent=tr('failedSelection');
      }
    },0));
  }
  draw();
}

function outline(view, actions) {
  const fragments = view.report.fragments.filter(f => f.documentId === view.doc.id);
  const rows = block('outline-items');
  const more = button(tr('next'), append, { css: 'compact' });
  const search = el('input', { type: 'search', placeholder: tr('outlineSearch'), 'aria-label': tr('outlineSearch'),
    autocomplete: 'off', oninput: find });
  const results = el('div', { class: 'outline-count', role: 'status' });
  let found, index, selected;
  function find() {
    const term = search.value.toLowerCase().trim();
    found = term ? fragments.filter(f => f.text.toLowerCase().includes(term) || f.id.toLowerCase().includes(term))
      : fragments;
    index = 0;
    rows.replaceChildren();
    results.textContent = found.length ? format(found.length) + ' · ' + view.doc.name : tr('searchEmpty');
    append();
  }
  function append() {
    const page = found.slice(index, index + 35);
    more.remove();
    for (const f of page) {
      rows.append(el('button', { type: 'button', class: 'outline-line' + (/^#/.test(f.text) ? ' heading' : ''),
        onclick: () => { selected = f; dialog.close(); } },
      el('code', {}, f.id), data(excerpt(f.text, 120)), txt(location(f))));
    }
    index += page.length;
    if (index < found.length) rows.append(more);
  }
  find();
  const dialog = modal(tr('outline'), block('modal-content', search, results, rows), tr('close'), 'wide',
    () => { if (selected) actions.source(selected.id); });
  search.focus();
}

function line(row, doc, selection, color, plain) {
  const original = doc.text.slice(row.start, row.end);
  const heading = !plain && row.line && original.match(/^(#{1,6})\s+/);
  const selected = selection && selection.start < row.end && selection.end > row.start;
  const cell = el('span', { class: 'line-text', dir: 'auto' });
  if (selected) {
    const begin = Math.max(row.start, selection.start);
    const end = Math.min(row.end, selection.end);
    cell.append(doc.text.slice(row.start, begin),
      el('mark', { class: color }, doc.text.slice(begin, end)), doc.text.slice(end, row.end));
  } else cell.append(heading ? original.slice(heading[0].length) : original);
  return block('text-line' + (selected ? ' selected ' + color : '') +
    (heading ? heading[1].length === 1 ? ' h1' : ' h2' : '') + (!original ? ' space' : ''),
  el('span', { class: 'line-number', 'aria-hidden': 'true' }, row.line), cell);
}

function centerWithin(scroller) {
  const target = scroller.querySelector('mark');
  if (!target || !scroller.isConnected) return;
  const { top, bottom } = target.getBoundingClientRect();
  const frame = scroller.getBoundingClientRect();
  if (top < frame.top + 10 || bottom > frame.bottom - 28) {
    scroller.scrollTop += top - frame.top - scroller.clientHeight * 0.35;
  }
}

function paper(view, selection, toneName, page) {
  const raw = /\.(?:js|mjs|py|ts|css|html|sql|xml|json|yaml|yml|sh|toml)$/i.test(view.doc.name);
  const plain = raw || view.plain || !/\.md$/i.test(view.doc.name);
  const doc = el('article', { class: 'sheet' + (raw ? ' code' : ''), 'aria-label': view.doc.name },
    page.lines.map(row => line(row, view.doc, selection, toneName, plain)));
  return doc;
}

let rendering;
async function drawPDF(canvas, file, fragment, color) {
  rendering?.abort();
  const controller = new AbortController();
  rendering = controller;
  const observer = new MutationObserver(() => {
    if (!canvas.isConnected) controller.abort();
  });
  observer.observe(document.getElementById('studio'), { childList: true, subtree: true });
  try {
    const { renderPage } = await import('../next/files.js');
    if (!canvas.isConnected) return;
    await renderPage(file, fragment.page, canvas, { signal: controller.signal });
    if (!canvas.isConnected) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = { support: '#47c99859', conflict: '#ff775c66', partial: '#ffc34c70' }[color] || '#9398ff66';
    ctx.globalCompositeOperation = 'multiply';
    for (const r of fragment.rects.filter(validRect)) {
      ctx.fillRect(r.x * canvas.width, r.y * canvas.height, r.width * canvas.width, r.height * canvas.height);
    }
    ctx.globalCompositeOperation = 'source-over';
    canvas.parentElement.querySelector('.loading')?.remove();
    const first = fragment.rects.find(validRect);
    if (first) {
      const area = canvas.closest('.reading-area');
      area.scrollTop = Math.max(0, first.y * canvas.clientHeight - area.clientHeight / 3);
    }
  } catch {
    if (canvas.isConnected && !controller.signal.aborted)
      canvas.parentElement?.replaceChildren(el('p', { role: 'alert' }, tr('pdfError')));
  } finally {
    observer.disconnect();
    if (rendering === controller) rendering = null;
  }
}

function citationCheck(view, item, actions) {
  const conflict = item.status !== 'VALID';
  return el('button', { class: 'citation-check ' + (conflict ? 'flag' : ''), type: 'button',
    disabled: !view.fragments.has(item.reference),
    onclick: () => actions.source(item.reference),
  }, icon(conflict ? 'info' : 'check', 15), txt(tr('citation')), el('code', {}, '[' + item.reference + ']'),
  txt('· ' + tr(item.status === 'CONTRADICTED' ? 'CONTRADICTED_CITE' : item.status)));
}

function dock(view, actions, selection) {
  const { claim, fragment, link } = view;
  const links = claim.evidence;
  const idx = links.indexOf(link);
  const rows = [];
  if (link) {
    rows.push(verdict(link.relation),
      txt(location(fragment), 'location'), el('code', {}, '[' + fragment.id + ']'));
  } else if (fragment) {
    rows.push(txt(tr('noLink'),'unverified'),txt(location(fragment)), el('code', {}, '[' + fragment.id + ']'));
  } else rows.push(txt(links.length ? tr('selectFragment') : tr('noEvidence'), 'bold'));
  const navigation = links.length > 1 && link && block('pagination',
    button(tr('previous'), () => actions.evidence(links[idx - 1]), { iconOnly: true, symbol: 'prev', disabled: idx < 1 }),
    txt((idx + 1) + ' / ' + links.length),
    button(tr('next'), () => actions.evidence(links[idx + 1]), { iconOnly: true, symbol: 'next', disabled: idx + 1 >= links.length }));
  const common = claim.supportingLineages === 1 && new Set(links.filter(e => e.relation === 'SUPPORTS')
    .map(e => e.documentId)).size > 1;
  return block('dock', block('dock-top', block('coordinates', rows),
    block('dock-tools', navigation, !link && links.length > 0 &&
      button(tr('back'), () => actions.evidence(links[0]), { symbol: 'focus', css: 'compact' }),
    !links.length && claim.verifiable && button(tr('reviewButton'), () => review(view,actions),
      { symbol:'eye', css:'compact review-pick' }),
    selection && button(tr(link ? 'copyCitation' : 'copyPassage'), () => copy(citation(view)),
      { symbol: 'copy', css: 'compact copy', 'aria-label': tr(link ? 'copyCitation' : 'copyPassage') }))),
  block('dock-notes',
    claim.citationChecks.map(item => citationCheck(view, item, actions)),
    (!claim.citationChecks.length || common) && el('p', {}, common ? tr('warningCopies') : tr('why_' + claim.status))));
}

export function sourceReader(view, actions) {
  const { doc, fragment, link } = view;
  const selection = exactSelection(view);
  const color = link ? tone(link.relation) : 'unmarked';
  const pages = segments(doc);
  const pageIndex = Math.max(0, pages.findIndex(page => page.start <= view.offset && view.offset < page.end));
  const file = view.files.get(doc.id);
  const area = el('div', { class: 'reading-area', tabindex: 0, 'aria-label': tr('source'), role: 'region' });
  function jump(index) {
    view.offset = pages[index].start;
    actions.paint('pager');
  }
  const pager = pages.length > 1 && !view.original && block('pagination',
    button(tr('previous'), () => jump(pageIndex - 1),
      { disabled: pageIndex === 0, symbol: 'prev', iconOnly: true, 'data-focus': 'pager-prev' }),
    txt(format(pageIndex + 1) + ' / ' + format(pages.length)),
    button(tr('next'), () => jump(pageIndex + 1),
      { disabled: pageIndex + 1 === pages.length, symbol: 'next', iconOnly: true, 'data-focus': 'pager-next' }));
  const tools = block('filebar',
    block('doc-switch', icon('source', 17), select(tr('chooseDoc'), doc.id,
      [...view.sources.values()].map(item => [item.id, item.name]), id => {
        view.goTo(undefined);
        view.docId = id;
        actions.paint('doc');
      }, 'file-choice'), icon('down', 16)),
    block('file-actions', pager,
      file && fragment?.page && button(tr(view.original ? 'text' : 'original'), () => {
        view.original = !view.original;
        actions.paint('pdf');
      }, { symbol: 'eye', css: 'compact', 'data-focus': 'pdf' }),
      button(tr('outline'), () => outline(view, actions), { symbol: 'outline', iconOnly: true, css: 'quiet' }),
      button(tr('details'), () => details(view), { symbol: 'info', iconOnly: true, css: 'quiet' })));
  if (fragment && !selection) area.append(el('p', { role: 'alert' }, tr('textNoMatch')));
  if (view.original && file && fragment?.page) {
    const canvas = el('canvas', { role: 'img', 'aria-label': doc.name + ' · ' + location(fragment) });
    area.append(block('pdf-page', !fragment.rects.some(validRect) && el('p', {}, tr('pdfNoBox')),
      block('loading', tr('loading')), canvas));
    requestAnimationFrame(() => drawPDF(canvas, file, fragment, color));
  } else {
    area.append(paper(view, selection, color, pages[pageIndex]));
    requestAnimationFrame(() => centerWithin(area));
  }
  return block('reader', tools, area, dock(view, actions, selection));
}
