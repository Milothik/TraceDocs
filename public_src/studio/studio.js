import { agentAccess } from './agent.js';
import { editAudit } from './editor.js';
import { example } from './example.js';
import { language, setLanguage, tr, format } from './locale.js';
import { workspace } from './model.js';
import { privacy } from './privacy.js';
import { sourceReader } from './reader.js';
import { exportReport } from './report.js';
import { evaluate } from './runner.js';
import { verdict } from './status.js';
import { block, button, data, el, icon, logo, select, txt, announce, modal } from './ui.js';
import { comparison, graph, pairCount, trace } from './views.js';

const root = document.getElementById('studio');
const mobile = matchMedia('(max-width: 760px)');
const agent = agentAccess();
const tabs = { source: sourceReader, compare: comparison, graph, trace };
let view, pending;
const focus = name => root.querySelector('[data-focus="' + name + '"]');

// The same link opens the same example in Studio and the offline download.
setLanguage(new URLSearchParams(location.search).get('lang') || document.documentElement.lang);

function setView(next) {
  pending?.abort();
  pending = null;
  agent.disable();
  view = next;
  paint();
}

async function sample() {
  setView(null);
  const controller = new AbortController();
  pending = controller;
  paint();
  try {
    const input = example(language());
    const report = await evaluate(input, controller.signal);
    if (pending !== controller) return;
    setView(workspace(input, report, { sample: true }));
    announce(tr('done'));
  } catch {
    if (pending !== controller) return;
    setView(null);
    root.querySelector('.welcome').append(el('p', { role: 'alert' }, tr('error')));
  }
}

function edit(base) {
  editAudit(base, ({ input, report, files }) => {
    setView(workspace(input, report, { files }));
    announce(tr('done'));
    focus('claim-0')?.focus();
  });
}

function updateLanguage(code) {
  if (code === language()) return;
  setLanguage(code);
  if (view?.sample || pending) sample();
  else paint('language');
}

function header() {
  const localButton = button(tr(agent.enabled ? 'enabled' : 'local'), () => {
    privacy(agent, view, () => {
      const updated = header();
      root.querySelector('.appbar').replaceWith(updated);
    }, () => setView(null));
  }, { css: 'local quiet' + (agent.enabled ? ' on' : ''), symbol: agent.enabled ? 'link' : 'lock',
    'aria-label': tr(agent.enabled ? 'enabled' : 'local') + ' · ' + tr('localInfo'), title: tr('localInfo') });
  const locale = select(tr('language'), language(), [['en','EN'],['es','ES']], updateLanguage, 'language');
  locale.dataset.focus = 'language';
  return el('header', { class: 'appbar' },
    block('brand', logo(), txt('TraceDocs')),
    view?.sample && txt(tr('sample'), 'sample-label'),
    block('top-actions', localButton, block('langs', icon('globe', 16), locale, icon('down', 14)),
      view && button(tr('export'), () => exportReport(view),
        { symbol: 'download', css: 'top-export', 'aria-label': tr('export') }),
      button(tr('new'), () => edit(null), { symbol: 'plus', css: 'primary new', 'aria-label': tr('new'), disabled: !!pending })));
}

function welcome() {
  if (pending) return el('main', { class: 'welcome', id: 'content' },
    block('loader', logo()), el('h1', {}, tr('processing')), button(tr('cancel'), () => setView(null)));
  return el('main', { class: 'welcome', id: 'content' },
    logo(), el('h1', {}, tr('empty')), el('p', {}, tr('emptyHint')),
    block('button-row', button(tr('openSample'), sample, { symbol: 'source' }),
      button(tr('new'), () => edit(null), { symbol: 'plus', css: 'primary' })));
}

function viewClaim(index) {
  const claim = view.report.claims[index];
  if (!claim) return;
  view.select(index);
  view.mobileClaims = false;
  if (view.filter && claim.status !== view.filter) view.filter = '';
  paint(mobile.matches ? 'mobile-claim' : 'claim-' + index);
  announce(tr('claim') + ' ' + (index + 1) + '. ' + tr(claim.status) + '. ' + claim.text);
}

function follow() {
  view.mobileClaims = false;
  view.tab = 'source';
  paint('source');
}

const actions = {
  paint, claim: viewClaim, edit: () => edit(view),
  tab(name) { view.tab = name; view.mobileClaims = false; paint(name); },
  source(id) { view.goTo(id); follow(); },
  document(id) { view.goTo(undefined); view.docId = id; follow(); },
  evidence(link) { view.goTo(link.fragmentId, link); follow(); },
};

function claimRows() {
  const { claims } = view.report;
  return el('ol', { class: 'claim-list', 'aria-label': tr('claimCount') },
    claims.map((item, index) => {
      if (view.filter && item.status !== view.filter) return null;
      const active = view.claimIndex === index;
      const wrong = item.citationChecks.some(check => !['VALID', 'CONTRADICTED'].includes(check.status));
      return el('li', { value: index + 1 }, el('button', {
        type: 'button', 'aria-current': active ? 'true' : null,
        'data-focus': 'claim-' + index, class: 'claim-button', onclick: () => viewClaim(index),
      }, txt(String(index + 1).padStart(2, '0'), 'claim-index'),
      el('span', { class: 'claim-body' }, data(item.text, 'assertion'),
        el('span', { class: 'claim-meta' }, verdict(item.status),
          wrong && txt(tr('checkCitation'), 'bad-citation'))),
      icon('next', 16)));
    }));
}

function filterClaims() {
  const statuses = [...new Set(view.report.claims.map(item => item.status))];
  const options = [['', tr('all')], ...statuses.map(k => [k, tr(k)])];
  const filter = select(tr('filter'), view.filter, options, value => {
    view.filter = value;
    if (value && view.claim.status !== value)
      view.select(view.report.claims.findIndex(item => item.status === value));
    paint('filter');
  });
  filter.dataset.focus = 'filter';
  return block('filterbox' + (view.filter ? ' filtered' : ''), icon('filter', 17), filter, icon('down', 15));
}

function coverageLink() {
  const { coverage } = view.report;
  return el('button', { type: 'button', class: 'coverage-link', onclick: () => actions.tab('trace') },
    el('span', { class: 'coverage-heading' }, txt(tr('coverage')), txt(pairCount(coverage), 'coverage-digits'), icon('next', 16)),
    el('progress', { max: coverage.total || 1, value: coverage.evaluated, 'aria-label': tr('coverageOf') }),
    txt(coverage.complete ? tr('coverageUnit') + ' · ' + tr('localRules') : tr('missing'), 'coverage-note'));
}

function sidebar() {
  const { claims } = view.report;
  return el('section', { class: 'sidebar', 'aria-labelledby': 'audit-heading' },
    block('summary',
      block('sidebar-title', el('h1', { id: 'audit-heading' }, tr('audit')),
        button(tr('editShort'), actions.edit, { css: 'compact', symbol: 'marker', 'aria-label': tr('edit') })),
      view.sample && txt(tr('sample'), 'mobile-label'),
      block('filter-row', txt(tr('claims') + ' (' + claims.length + ')', 'caption'), filterClaims())),
    claimRows(), coverageLink());
}

function currentInfo() {
  const { claim } = view;
  modal(tr('claim') + ' ' + (view.claimIndex + 1), block('modal-content',
    verdict(claim.status), el('blockquote', { dir: 'auto' }, claim.text),
    el('p', {}, tr('why_' + claim.status)), el('p', {}, tr('limit'))), tr('close'));
}

function navigatorButtons() {
  const count = view.report.claims.length;
  const previous = view.claimIndex - 1;
  const next = view.claimIndex + 1;
  return block('nav-claims',
    button(tr('prevClaim'), () => viewClaim(previous), { disabled: previous < 0, iconOnly: true, symbol: 'prev' }),
    txt(format(view.claimIndex + 1) + ' / ' + format(count)),
    button(tr('nextClaim'), () => viewClaim(next), { disabled: next >= count, iconOnly: true, symbol: 'next' }));
}

function workbench() {
  const mobileBar = block('compact-header',
    button(tr('claims'), () => {
      view.mobileClaims = true;
      paint('claim-' + view.claimIndex);
    }, { symbol: 'prev', css: 'quiet compact', 'data-focus': 'mobile-claim' }),
    verdict(view.claim.status), navigatorButtons());
  const nav = el('nav', { class: 'views', 'aria-label': tr('workspace') },
    Object.keys(tabs).map(key => button(tr(key), () => actions.tab(key),
      { symbol: key, 'data-focus': key, 'aria-current': key === view.tab ? 'page' : null, css: 'view' })));
  return el('section', { class: 'workbench', 'aria-label': tr('workspace') },
    mobileBar,
    el('button', { type: 'button', class: 'compact-claim', onclick: currentInfo, title: tr('expand') }, data(view.claim.text)),
    block('view-bar', nav, navigatorButtons()),
    tabs[view.tab](view, actions));
}

function paint(refocus) {
  const oldScroll = root.querySelector('.claim-list')?.scrollTop ?? 0;
  const skip = el('a', { class: 'skip', href: '#content' }, tr('skip'));
  const content = view ? el('main', { id: 'content', tabindex: -1,
    class: 'workspace ' + (view.mobileClaims ? 'show-list' : 'show-item') },
  sidebar(), workbench()) : welcome();
  root.setAttribute('aria-busy', String(!!pending));
  root.replaceChildren(skip, header(), content);
  if (refocus) {
    const list = root.querySelector('.claim-list');
    if (list) list.scrollTop = oldScroll;
    const target = refocus === 'doc' ? root.querySelector('.file-choice') :
      refocus === 'pager' ? root.querySelector('.file-actions .pagination button:enabled') : focus(refocus);
    target?.focus({ preventScroll: true });
    if (target?.classList.contains('claim-button')) target.scrollIntoView({ block: 'nearest' });
  }
}

addEventListener('pagehide', () => {
  pending?.abort();
  agent.disable();
});
addEventListener('pageshow', event => { if (event.persisted) paint(); });
sample();
