import { compareDocuments } from '../next/compare.js';
import { tr, format } from './locale.js';
import { el, block, icon, data, txt, button, select, excerpt } from './ui.js';
import { records, verdict, tone, location } from './status.js';

const panel = (...content) => el('div', { class: 'panel', tabindex: 0, role: 'region',
  'aria-label': tr('workspace') }, ...content);

function paging(items, render, none, pageSize = 25) {
  const box = block('pages');
  let offset = 0;
  function show(next) {
    offset = next;
    const prev = button(tr('previous'), () => show(offset - pageSize),
      { disabled: !offset, symbol: 'prev', iconOnly: true });
    const forward = button(tr('next'), () => show(offset + pageSize),
      { disabled: offset + pageSize >= items.length, symbol: 'next', iconOnly: true });
    const pager = block('pagination', prev, txt(format(offset + 1) + '–' +
      format(Math.min(items.length, offset + pageSize)) + ' / ' + format(items.length)), forward);
    const controls = items.length > pageSize;
    box.replaceChildren(...(controls ? [pager] : []),
      items.length ? render(items.slice(offset, offset + pageSize)) : el('p', {}, none));
    if (box.isConnected && controls) {
      (forward.disabled ? prev : forward).focus({ preventScroll: true });
      box.scrollIntoView({ block: 'nearest' });
    }
  }
  show(0);
  return box;
}

export function comparison(view, actions) {
  if (view.sources.size === 1) return panel(el('h2', {}, tr('pair')), el('p', {}, tr('pairHint')),
    button(tr('edit'), actions.edit, { symbol: 'plus' }));
  const items = [...view.sources.values()].map(d => [d.id, d.name]);
  function swap() {
    [view.left, view.right] = [view.right, view.left];
    actions.paint('swap');
  }
  function chooser(side, other, label) {
    const input = select(tr(label), view[side], items, id => {
      if (view[other] === id) view[other] = view[side];
      view[side] = id;
      actions.paint(side);
    });
    input.dataset.focus = side;
    return el('label', {}, tr(label), input);
  }
  const controls = block('pair',
    chooser('left', 'right', 'before'),
    button(tr('swap'), swap, { symbol: 'swap', iconOnly: true, 'data-focus': 'swap' }),
    chooser('right', 'left', 'after'));
  let rows;
  try { rows = compareDocuments(view.sources.get(view.left), view.sources.get(view.right)); }
  catch { return panel(el('h2', {}, tr('pair')), controls, el('p', { role: 'alert' }, tr('tooBig'))); }
  const stats = Object.fromEntries(['added','removed','unchanged']
    .map(type => [type, rows.filter(r => r.type === type).length]));
  const changed = stats.added + stats.removed > 0;
  const counts = block('diff-summary', Object.entries(stats).map(([k, n]) => txt(tr(k) + ' ' + format(n), k)),
    el('label', {}, el('input', { type: 'checkbox', checked: view.changesOnly, 'data-focus': 'changes',
      onchange: event => { view.changesOnly = event.target.checked; actions.paint('changes'); } }), tr('changesOnly')));
  const filtered = view.changesOnly ? rows.filter(r => r.type !== 'unchanged') : rows;
  const render = items => block('diff-list', items.map(r => block('diff-row ' + r.type,
    txt(r.beforeLine ?? '', 'line-pos'), txt(r.type === 'removed' ? '' : r.line, 'line-pos'),
    txt({ added: '+', removed: '−', unchanged: ' ' }[r.type], 'operation'),
    txt(tr(r.type), 'sr'), data(r.text, 'diff-line'))));
  return panel(el('h2', {}, tr('pair')), controls, el('p', {}, tr('compareNote')), counts,
    !changed && el('p', {}, tr('same')), (changed || !view.changesOnly) && paging(filtered, render, '', 70));
}

function switchScope(view, actions, scope) {
  return el('label', { class: 'switch' },
    el('input', { type: 'checkbox', 'data-focus': scope, checked: !view[scope],
      onchange: e => { view[scope] = !e.target.checked; actions.paint(scope); } }),
    tr('focusEdges'));
}

function relationGraph(view, actions) {
  const claim = view.claim;
  const claimId = 'claim:' + claim.id;
  const links = new Map(claim.evidence.map(e => ['evidence:' + e.id, e]));
  const edges = view.report.graph.edges.filter(e => e.to === claimId && links.has(e.from));
  return block('map',
    block('claim-node', txt(tr('claim') + ' ' + (view.claimIndex + 1), 'kicker'),
      data(excerpt(claim.text, 170)), verdict(claim.status)),
    paging(edges, items => block('branches', items.map(edge => {
      const evidence = links.get(edge.from);
      return block('branch ' + tone(edge.type),
        block('wire', icon('arrow', 15), txt(tr(edge.type))),
        el('button', { type: 'button', class: 'evidence-node', onclick: () => actions.evidence(evidence) },
          block('node-head', icon('source', 15), data(view.sources.get(evidence.documentId).name), icon('next', 14)),
          data(excerpt(evidence.quote, 100)), el('code', {}, evidence.fragmentId + ' · ' + location(evidence))));
    })), tr('noEvidenceHint'), 4));
}

function graphTable(view, actions) {
  const { graph } = view.report;
  const nodes = new Map(graph.nodes.map(n => [n.id, n]));
  const indices = new Map(view.report.claims.map((c, i) => [c.id, i]));
  const evidence = new Map();
  view.report.claims.forEach((claim, index) => {
    for (const link of claim.evidence) evidence.set(link.id, { link, index });
  });
  const selected = new Set(['claim:' + view.claim.id, 'evaluation:' + view.claim.id,
    ...view.claim.evidence.map(e => 'evidence:' + e.id)]);
  const edges = view.allEdges ? graph.edges : graph.edges.filter(e => selected.has(e.from) || selected.has(e.to));
  const types = [...new Set(edges.map(e => e.type))].sort();
  const current = types.includes(view.edgeType) ? view.edgeType : '';
  const type = select(tr('relation'), current, [['', tr('allEdges')], ...types.map(t => [t, t])], value => {
    view.edgeType = value;
    actions.paint('edge-type');
  });
  type.dataset.focus = 'edge-type';
  function link(id) {
    const node = nodes.get(id);
    const label = excerpt(id, 44);
    const buttons = {
      Claim: () => actions.claim(indices.get(node.ref)),
      Evaluation: () => { view.select(indices.get(node.ref)); actions.tab('trace'); },
      Document: () => actions.document(node.ref),
      DocumentVersion: () => actions.document(node.ref),
      Fragment: () => actions.source(node.ref),
      Evidence: () => {
        const { link, index } = evidence.get(node.ref);
        view.select(index);
        actions.evidence(link);
      },
    };
    return buttons[node?.type] ?
      el('button', { type: 'button', class: 'node-link', title: node.label, onclick: buttons[node.type] }, data(label)) :
      data(label);
  }

  return block('relations',
    block('list-controls', type, switchScope(view, actions, 'allEdges')),
    paging(edges.filter(e => !current || e.type === current), items =>
      el('table', {}, el('caption', { class: 'sr' }, tr('edges')),
        el('thead', {}, el('tr', {}, ['from','relation','to'].map(k => el('th', { scope: 'col' }, tr(k))))),
        el('tbody', {}, items.map(edge => el('tr', {},
          el('td', {}, link(edge.from)),
          el('td', {}, el('code', {}, edge.type), el('small', {}, tr(edge.origin))),
          el('td', {}, link(edge.to)))))), tr('noRelations')));
}

export function graph(view, actions) {
  const { nodes, edges } = view.report.graph;
  return panel(block('panel-heading', el('h2', {}, tr('graphTitle')),
    txt(format(nodes.length) + ' ' + tr('nodes').toLowerCase() + ' · ' +
      format(edges.length) + ' ' + tr('edges').toLowerCase())),
  el('p', {}, tr('graphHint')), relationGraph(view, actions), graphTable(view, actions));
}

export function pairCount(coverage) {
  return format(coverage.evaluated) + ' / ' + format(coverage.total);
}

function rows(view, actions) {
  const items = view.allTrace ? view.report.trace : view.report.trace.filter(r => r.claimId === view.claim.id);
  return paging(items, page => el('table', { class: 'trace-table' },
    el('caption', { class: 'sr' }, tr('reviewedPair')),
    el('thead', {}, el('tr', {}, ['claim','fragment','relation','scores'].map(k => el('th', { scope: 'col' }, tr(k))))),
    el('tbody', {}, page.map(row => {
      const evidence = Object.entries(row.scores ?? {});
      const click = () => {
        view.select(view.report.claims.findIndex(c => c.id === row.claimId));
        actions.source(row.fragmentId);
      };
      return el('tr', {}, el('td', {}, row.claimId),
        el('td', {}, el('button', { type: 'button', class: 'node-link', onclick: click }, data(row.fragmentId))),
        el('td', {}, tr(row.relation || row.error)),
        el('td', {}, evidence.length ? evidence.map(([key,n]) => el('small', {}, key + ' ' + n)) : '—'));
    }))), tr('noTrace'));
}

export function trace(view, actions) {
  const { claim, report } = view;
  const { provider, coverage, metrics } = report;
  return panel(
    el('h2', {}, tr('traceTitle')),
    block('trace-stats', [
      ['coverageOf', pairCount(coverage)], ['previewOnly', coverage.previewOnly], ['skipped', coverage.skipped],
    ].map(([key, value]) => block('stat', txt(tr(key)), el('strong', {}, value)))),
    el('p', {}, tr('coverageHint') + ' ' + tr('limit')),
    report.warnings.length > 0 && block('warnings', el('h3', {}, tr('warnings')),
      report.warnings.map(value => el('p', {}, data(value)))),
    block('decision', verdict(claim.status), data(claim.text), el('p', {}, tr('why_' + claim.status)),
      records([
        [tr('coverageOf'), pairCount(claim.coverage)],
        [tr('reasons'), claim.reasons.join(', ')],
        [tr('supportGroups'), claim.supportingLineages],
      ]),
      claim.sensitivity?.length > 0 && el('details', {},
        el('summary', {}, tr('sensitivity')), el('p', {}, tr('sensitivityNote')),
        records(claim.sensitivity.map(row => [tr('without') + ' ' + row.lineage, tr(row.without)])))),
    el('details', { class: 'run' }, el('summary', {}, tr('detailsRun')),
      records([
        [tr('provider'), provider.id + ' ' + provider.version], [tr('method'), tr(provider.method)],
        [tr('calls'), metrics.calls], [tr('cacheHits'), metrics.cacheHits],
        [tr('tokens'), metrics.tokens ?? tr('unavailable')], [tr('latency'), metrics.latencyMs + ' ms'],
        [tr('auditId'), report.auditId], [tr('created'), report.createdAt], [tr('policy'), report.policy],
      ])),
    block('list-controls', el('h3', {}, tr('reviewedPair')), switchScope(view, actions, 'allTrace')),
    el('p', {}, tr('scoreHint')), rows(view, actions));
}
